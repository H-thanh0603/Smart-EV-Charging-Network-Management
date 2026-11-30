//! The Rust port of `src/ocpp/state-machine.ts`.

#![forbid(unsafe_code)]

mod pinned;

use crate::js::{as_number, is_undefined, number, number_to_string, string_units};
use serde_json::{Map, Value};
use time::{OffsetDateTime, PrimitiveDateTime, macros::format_description};

const MAX_CONNECTORS: f64 = 256.0;
const DEFAULT_STALE_MS: f64 = 300_000.0;
const CONNECTOR_COUNT_ERROR: &str =
    "RangeError: connectorCount must be an integer between 0 and 256";

/// Port of `mapOcppStatus` (`src/ocpp/state-machine.ts:67`).
pub fn map_ocpp_status(ocpp_status: String) -> Result<String, String> {
    Ok(match ocpp_status.as_str() {
        "Available" | "Preparing" | "Charging" | "SuspendedEV" | "SuspendedEVSE" | "Finishing"
        | "Faulted" | "Unavailable" | "Reserved" => ocpp_status,
        _ => "Available".into(),
    })
}

/// Port of `validateTransition` (`src/ocpp/state-machine.ts:86`).
pub fn validate_transition(current: String, next: String) -> Result<Option<String>, String> {
    let valid = match current.as_str() {
        "Available" => matches!(
            next.as_str(),
            "Preparing" | "Reserved" | "Faulted" | "Unavailable"
        ),
        "Preparing" => matches!(
            next.as_str(),
            "Available" | "Charging" | "Faulted" | "Unavailable"
        ),
        "Charging" => matches!(
            next.as_str(),
            "SuspendedEV" | "SuspendedEVSE" | "Finishing" | "Faulted" | "Unavailable"
        ),
        "SuspendedEV" | "SuspendedEVSE" => {
            matches!(
                next.as_str(),
                "Charging" | "Finishing" | "Faulted" | "Unavailable"
            )
        }
        "Finishing" => matches!(next.as_str(), "Available" | "Faulted" | "Unavailable"),
        "Faulted" => matches!(next.as_str(), "Unavailable" | "Available"),
        "Unavailable" => matches!(next.as_str(), "Available" | "Faulted"),
        "Reserved" => matches!(next.as_str(), "Available" | "Faulted" | "Unavailable"),
        _ => false,
    };
    Ok(valid.then_some(next))
}

/// Port of `createChargePointState` (`src/ocpp/state-machine.ts:95`).
pub fn create_charge_point_state(
    charge_point_id: String,
    connector_count: f64,
) -> Result<Value, String> {
    if !connector_count.is_finite()
        || connector_count.fract() != 0.0
        || !(0.0..=MAX_CONNECTORS).contains(&connector_count)
    {
        return Err(CONNECTOR_COUNT_ERROR.into());
    }
    let mut entries = Vec::new();
    for i in 1..=(connector_count as u32) {
        let mut connector = Map::new();
        connector.insert("connectorId".into(), number(f64::from(i)));
        connector.insert("status".into(), Value::String("Unavailable".into()));
        connector.insert("errorCode".into(), Value::String("NoError".into()));
        connector.insert("lastStatusChange".into(), date_marker(pinned::now_ms()));
        entries.push(Value::Array(vec![
            number(f64::from(i)),
            Value::Object(connector),
        ]));
    }
    let mut connectors = Map::new();
    connectors.insert("$map".into(), Value::Array(entries));
    let mut out = Map::new();
    out.insert("chargePointId".into(), Value::String(charge_point_id));
    out.insert("status".into(), Value::String("Offline".into()));
    out.insert("connectors".into(), Value::Object(connectors));
    out.insert("lastHeartbeat".into(), date_marker(pinned::now_ms()));
    Ok(Value::Object(out))
}

/// Port of `isChargePointStale` (`src/ocpp/state-machine.ts:126`).
pub fn is_charge_point_stale(state: Value, threshold_ms: Value) -> Result<bool, String> {
    if state.is_null() {
        return Err(type_error(
            "Cannot read properties of null (reading 'lastHeartbeat')",
        ));
    }
    let heartbeat_ms = date_get_time(property(&state, "lastHeartbeat"), "state.lastHeartbeat")?;
    let elapsed = pinned::now_ms() - heartbeat_ms;
    let threshold = if is_undefined(&threshold_ms) {
        DEFAULT_STALE_MS
    } else {
        js_number(&threshold_ms)
    };
    Ok(!(elapsed.is_nan() || threshold.is_nan()) && elapsed > threshold)
}

/// Port of `getConnectorSessionDuration` (`src/ocpp/state-machine.ts:134`).
pub fn get_connector_session_duration(
    state: Value,
    connector_id: f64,
) -> Result<Option<f64>, String> {
    if state.is_null() {
        return Err(type_error(
            "Cannot read properties of null (reading 'connectors')",
        ));
    }
    let connectors = property(&state, "connectors");
    let entries = map_entries(connectors).ok_or_else(|| match connectors {
        None => type_error("Cannot read properties of undefined (reading 'get')"),
        Some(Value::Null) => type_error("Cannot read properties of null (reading 'get')"),
        _ => type_error("state.connectors.get is not a function"),
    })?;
    let connector = entries.iter().find_map(|entry| {
        let pair = entry.as_array()?;
        if pair
            .first()
            .is_some_and(|key| same_number_key(key, connector_id))
        {
            pair.get(1)
        } else {
            None
        }
    });
    let Some(connector) = connector else {
        return Ok(None);
    };
    if !property(connector, "transactionId").is_some_and(js_truthy) {
        return Ok(None);
    }
    let changed_ms = date_get_time(
        property(connector, "lastStatusChange"),
        "conn.lastStatusChange",
    )?;
    Ok(Some(pinned::now_ms() - changed_ms))
}

fn date_marker(ms: f64) -> Value {
    let mut out = Map::new();
    out.insert("$date".into(), Value::String(format_iso_ms(ms)));
    Value::Object(out)
}

fn property<'a>(value: &'a Value, key: &str) -> Option<&'a Value> {
    match value {
        Value::Object(o) if !is_marker_object(o) => o.get(key),
        _ => None,
    }
}

fn is_marker_object(o: &Map<String, Value>) -> bool {
    const KEYS: [&str; 9] = [
        "$undefined",
        "$num",
        "$utf16",
        "$bigint",
        "$date",
        "$map",
        "$set",
        "$bytes",
        "$buffer",
    ];
    o.len() == 1 && o.keys().next().is_some_and(|k| KEYS.contains(&k.as_str()))
}

fn marker<'a>(value: &'a Value, key: &str) -> Option<&'a Value> {
    value
        .as_object()
        .filter(|o| o.len() == 1)
        .and_then(|o| o.get(key))
}

fn map_entries(value: Option<&Value>) -> Option<&[Value]> {
    marker(value?, "$map")?.as_array().map(Vec::as_slice)
}

fn same_number_key(key: &Value, wanted: f64) -> bool {
    match as_number(key) {
        Some(x) if x.is_nan() && wanted.is_nan() => true,
        Some(x) => x == wanted,
        None => false,
    }
}

fn date_get_time(value: Option<&Value>, path: &str) -> Result<f64, String> {
    match value {
        None => Err(type_error(
            "Cannot read properties of undefined (reading 'getTime')",
        )),
        Some(Value::Null) => Err(type_error(
            "Cannot read properties of null (reading 'getTime')",
        )),
        Some(v) => marker(v, "$date")
            .and_then(Value::as_str)
            .map(|text| parse_iso_ms(text).unwrap_or(f64::NAN))
            .ok_or_else(|| type_error(&format!("{path}.getTime is not a function"))),
    }
}

fn type_error(message: &str) -> String {
    format!("TypeError: {message}")
}

fn js_truthy(value: &Value) -> bool {
    match value {
        Value::Null => false,
        Value::Bool(b) => *b,
        Value::Number(n) => n.as_f64().is_some_and(|x| x != 0.0 && !x.is_nan()),
        Value::String(s) => !s.is_empty(),
        Value::Array(_) => true,
        Value::Object(_) => {
            if is_undefined(value) {
                false
            } else if let Some(x) = as_number(value) {
                x != 0.0 && !x.is_nan()
            } else if let Some(units) = marker(value, "$utf16").and_then(Value::as_array) {
                !units.is_empty()
            } else {
                true
            }
        }
    }
}

fn js_number(value: &Value) -> f64 {
    match value {
        Value::Null => 0.0,
        Value::Bool(b) => u8::from(*b) as f64,
        Value::Number(n) => n.as_f64().unwrap_or(f64::NAN),
        Value::String(s) => js_number_from_string(s),
        Value::Array(items) => js_array_number(items),
        Value::Object(_) => {
            if is_undefined(value) {
                f64::NAN
            } else if let Some(x) = as_number(value) {
                x
            } else if let Some(text) = marker(value, "$date").and_then(Value::as_str) {
                parse_iso_ms(text).unwrap_or(f64::NAN)
            } else if let Some(units) = string_units(value) {
                js_number_from_string(&String::from_utf16_lossy(&units))
            } else {
                f64::NAN
            }
        }
    }
}

fn js_array_number(items: &[Value]) -> f64 {
    let text = items.iter().map(joined_value).collect::<Vec<_>>().join(",");
    js_number_from_string(&text)
}

fn joined_value(value: &Value) -> String {
    match value {
        Value::Null => String::new(),
        Value::Bool(b) => b.to_string(),
        Value::Number(n) => number_to_string(n.as_f64().unwrap_or(f64::NAN)),
        Value::String(s) => s.clone(),
        Value::Array(items) => items.iter().map(joined_value).collect::<Vec<_>>().join(","),
        Value::Object(_) => {
            if is_undefined(value) {
                String::new()
            } else if let Some(x) = as_number(value) {
                number_to_string(x)
            } else if let Some(units) = string_units(value) {
                String::from_utf16_lossy(&units)
            } else {
                "[object Object]".into()
            }
        }
    }
}

fn js_number_from_string(input: &str) -> f64 {
    let s = input.trim();
    if s.is_empty() {
        return 0.0;
    }
    for (prefix, radix) in [("0x", 16), ("0b", 2), ("0o", 8)] {
        if let Some(digits) = s
            .strip_prefix(prefix)
            .or_else(|| s.strip_prefix(&prefix.to_uppercase()))
        {
            return parse_radix(digits, radix);
        }
    }
    s.parse().unwrap_or(f64::NAN)
}

fn parse_radix(digits: &str, radix: u32) -> f64 {
    if digits.is_empty() || !digits.chars().all(|c| c.is_digit(radix)) {
        return f64::NAN;
    }
    digits.chars().fold(0.0, |out, c| {
        out * radix as f64 + c.to_digit(radix).unwrap_or(0) as f64
    })
}

fn parse_iso_ms(text: &str) -> Option<f64> {
    if text == "Invalid" {
        return Some(f64::NAN);
    }
    const ISO: &[time::format_description::FormatItem<'static>] =
        format_description!("[year]-[month]-[day]T[hour]:[minute]:[second].[subsecond digits:3]Z");
    let time = PrimitiveDateTime::parse(text, ISO).ok()?.assume_utc();
    Some(time.unix_timestamp_nanos() as f64 / 1_000_000.0)
}

fn format_iso_ms(ms: f64) -> String {
    if !ms.is_finite() {
        return "Invalid".into();
    }
    let nanos = (ms.floor() as i128) * 1_000_000;
    let Ok(t) = OffsetDateTime::from_unix_timestamp_nanos(nanos) else {
        return "Invalid".into();
    };
    format!(
        "{:04}-{:02}-{:02}T{:02}:{:02}:{:02}.{:03}Z",
        t.year(),
        u8::from(t.month()),
        t.day(),
        t.hour(),
        t.minute(),
        t.second(),
        t.millisecond()
    )
}
