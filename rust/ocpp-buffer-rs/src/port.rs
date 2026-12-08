//! The Rust port of `src/ocpp/offline-buffer-core.ts`.

#![forbid(unsafe_code)]

use crate::js::{as_number, is_marker_object, is_undefined, number_to_string, string_units};
use crate::utf16::slice_units;
use serde_json::{Map, Value};
use time::{PrimitiveDateTime, macros::format_description};

const MAX_BUFFER_SIZE: f64 = 10_000.0;
const MAX_RETRIES: f64 = 3.0;
const PERSIST_SNAPSHOT_LIMIT: usize = 1_000;

fn push_bounded(state: &Value, item: Value) -> Result<Value, String> {
    let full = length_of(state)?.is_some_and(|x| x >= MAX_BUFFER_SIZE);
    let kept = slice_state_range(state, usize::from(full), usize::MAX)?;
    let mut out_state = spread_values(&kept)?;
    out_state.push(item);
    let dropped = if full {
        nullish_to_null(index_zero(state))
    } else {
        Value::Null
    };
    Ok(transition(Value::Array(out_state), dropped))
}

/// Port of `appendBufferedMessage` (`src/ocpp/offline-buffer-core.ts:46`).
pub fn append_buffered_message(state: Value, input: Value) -> Result<Value, String> {
    let mut message = Map::new();
    for key in ["chargePointId", "action", "payload", "timestamp"] {
        let value = property(&input, key)?.unwrap_or_else(crate::js::undefined);
        message.insert(key.into(), value);
    }
    message.insert("retries".into(), crate::js::number(0.0));
    push_bounded(&state, Value::Object(message))
}

/// Port of `flushBufferedMessages` (`src/ocpp/offline-buffer-core.ts:66`).
pub fn flush_buffered_messages(state: Value, charge_point_id: String) -> Result<Value, String> {
    if let Some(error) = cannot_read(&state, "filter") {
        return Err(error);
    }
    let Some(items) = state.as_array() else {
        return Err(type_error("state.filter is not a function"));
    };
    let mut matches = Vec::new();
    let mut remaining = Vec::new();
    for message in items {
        let id = property(message, "chargePointId")?;
        if id.as_ref().and_then(Value::as_str) == Some(charge_point_id.as_str()) {
            matches.push(message.clone());
        } else {
            remaining.push(message.clone());
        }
    }
    Ok(object(vec![
        ("state", Value::Array(remaining)),
        ("messages", Value::Array(matches)),
    ]))
}

/// Port of `rebufferBufferedMessage` (`src/ocpp/offline-buffer-core.ts:79`).
pub fn rebuffer_buffered_message(state: Value, message: Value) -> Result<Value, String> {
    let retries = property(&message, "retries")?.unwrap_or_else(crate::js::undefined);
    if js_number(&retries) < MAX_RETRIES {
        return push_bounded(
            &state,
            spread_message_with_retries(&message, plus_one(&retries)),
        );
    }
    let out_state = slice_state_range(&state, 0, usize::MAX)?;
    Ok(transition(out_state, message))
}

/// Port of `calculateBufferedMessageStats` (`src/ocpp/offline-buffer-core.ts:93`).
pub fn calculate_buffered_message_stats(state: Value, now_ms: f64) -> Result<Value, String> {
    let items = spread_values(&state)?;
    let mut by_action = Map::new();
    let mut oldest: Option<f64> = None;

    for message in &items {
        let action = property(message, "action")?.unwrap_or_else(crate::js::undefined);
        let key = property_key(&action);
        let count = by_action.get(&key).and_then(Value::as_f64).unwrap_or(0.0);
        by_action.insert(key, crate::js::number(count + 1.0));

        let timestamp = property(message, "timestamp")?;
        let timestamp_ms = date_get_time(timestamp.as_ref())?;
        let age = now_ms - timestamp_ms;
        if oldest.is_none() || age > oldest.unwrap_or(f64::NAN) {
            oldest = Some(age);
        }
    }

    let size = length_of(&state)?.unwrap_or(0.0);
    Ok(object(vec![
        ("size", crate::js::number(size)),
        (
            "oldestMs",
            oldest.map(crate::js::number).unwrap_or(Value::Null),
        ),
        ("byAction", Value::Object(by_action)),
    ]))
}

/// Port of `snapshotBufferedMessages` (`src/ocpp/offline-buffer-core.ts:110`).
pub fn snapshot_buffered_messages(state: Value) -> Result<Value, String> {
    slice_state_range(&state, 0, PERSIST_SNAPSHOT_LIMIT)
}

fn object(entries: Vec<(&str, Value)>) -> Value {
    let mut out = Map::new();
    for (key, value) in entries {
        out.insert(key.into(), value);
    }
    Value::Object(out)
}

fn transition(state: Value, dropped: Value) -> Value {
    object(vec![("state", state), ("dropped", dropped)])
}

fn type_error(message: &str) -> String {
    format!("TypeError: {message}")
}

fn cannot_read(value: &Value, key: &str) -> Option<String> {
    if value.is_null() {
        Some(type_error(&format!(
            "Cannot read properties of null (reading '{key}')"
        )))
    } else if is_undefined(value) {
        Some(type_error(&format!(
            "Cannot read properties of undefined (reading '{key}')"
        )))
    } else {
        None
    }
}

fn property(value: &Value, key: &str) -> Result<Option<Value>, String> {
    if let Some(error) = cannot_read(value, key) {
        return Err(error);
    }
    Ok(match value {
        Value::Object(o) if !is_marker_object(o) => o.get(key).cloned(),
        _ => None,
    })
}

fn length_of(value: &Value) -> Result<Option<f64>, String> {
    if let Some(error) = cannot_read(value, "length") {
        return Err(error);
    }
    Ok(match value {
        Value::Array(items) => Some(items.len() as f64),
        Value::String(s) => Some(s.encode_utf16().count() as f64),
        Value::Object(o) if string_units(value).is_some() => Some(units(value).len() as f64),
        Value::Object(o) if !is_marker_object(o) => o.get("length").map(js_number),
        _ => None,
    })
}

fn slice_state_range(state: &Value, start: usize, end: usize) -> Result<Value, String> {
    if let Some(error) = cannot_read(state, "slice") {
        return Err(error);
    }
    match state {
        Value::Array(items) => {
            let (start, end) = (start.min(items.len()), end.min(items.len()));
            let range = if start >= end {
                &[][..]
            } else {
                &items[start..end]
            };
            Ok(Value::Array(range.to_vec()))
        }
        Value::String(_) | Value::Object(_) if string_units(state).is_some() => {
            let units = units(state);
            Ok(crate::js::utf16_string(slice_units(&units, start, end)))
        }
        _ => Err(type_error("state.slice is not a function")),
    }
}

fn units(value: &Value) -> Vec<u16> {
    string_units(value).unwrap_or_default()
}

fn spread_values(value: &Value) -> Result<Vec<Value>, String> {
    match value {
        Value::Array(items) => Ok(items.clone()),
        Value::String(_) | Value::Object(_) if string_units(value).is_some() => {
            Ok(spread_string(&units(value)))
        }
        _ => Err(type_error("state is not iterable")),
    }
}

fn spread_string(units: &[u16]) -> Vec<Value> {
    String::from_utf16_lossy(units)
        .chars()
        .map(|c| Value::String(c.to_string()))
        .collect()
}

fn index_zero(state: &Value) -> Value {
    match state {
        Value::Array(items) => items.first().cloned().unwrap_or_else(crate::js::undefined),
        Value::String(_) | Value::Object(_) if string_units(state).is_some() => {
            let units = units(state);
            units
                .first()
                .map(|u| crate::js::utf16_string(std::slice::from_ref(u)))
                .unwrap_or_else(crate::js::undefined)
        }
        Value::Object(o) if !is_marker_object(o) => {
            o.get("0").cloned().unwrap_or_else(crate::js::undefined)
        }
        _ => crate::js::undefined(),
    }
}

fn nullish_to_null(value: Value) -> Value {
    if value.is_null() || is_undefined(&value) {
        Value::Null
    } else {
        value
    }
}

fn spread_message_with_retries(message: &Value, retries: Value) -> Value {
    let mut out = match message {
        Value::Object(o) if !is_marker_object(o) => o.clone(),
        _ => Map::new(),
    };
    out.insert("retries".into(), retries);
    Value::Object(out)
}

fn plus_one(value: &Value) -> Value {
    if let Some(units) = string_units(value) {
        let mut out = units;
        out.push(u16::from(b'1'));
        return crate::js::utf16_string(&out);
    }
    crate::js::number(js_number(value) + 1.0)
}

fn js_number(value: &Value) -> f64 {
    match value {
        Value::Null => 0.0,
        Value::Bool(b) => u8::from(*b) as f64,
        Value::Number(n) => n.as_f64().unwrap_or(f64::NAN),
        Value::String(s) => number_from_string(s),
        Value::Array(_) => number_from_string(&js_text(value)),
        Value::Object(_) => {
            if let Some(x) = as_number(value) {
                x
            } else if let Some(text) = marker(value, "$date").and_then(Value::as_str) {
                parse_iso_ms(text).unwrap_or(f64::NAN)
            } else if let Some(units) = string_units(value) {
                number_from_string(&String::from_utf16_lossy(&units))
            } else {
                f64::NAN
            }
        }
    }
}

fn js_text(value: &Value) -> String {
    match value {
        Value::Null => "null".into(),
        Value::Bool(b) => b.to_string(),
        Value::Number(n) => number_to_string(n.as_f64().unwrap_or(f64::NAN)),
        Value::String(s) => s.clone(),
        Value::Array(items) => items.iter().map(js_text).collect::<Vec<_>>().join(","),
        Value::Object(_) => {
            if is_undefined(value) {
                "undefined".into()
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

fn number_from_string(input: &str) -> f64 {
    let s = input.trim();
    if s.is_empty() {
        0.0
    } else {
        s.parse().unwrap_or(f64::NAN)
    }
}

fn marker<'a>(value: &'a Value, key: &str) -> Option<&'a Value> {
    value
        .as_object()
        .filter(|o| o.len() == 1)
        .and_then(|o| o.get(key))
}

fn property_key(value: &Value) -> String {
    if is_undefined(value) {
        "undefined".into()
    } else {
        js_text(value)
    }
}

fn date_get_time(value: Option<&Value>) -> Result<f64, String> {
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
            .ok_or_else(|| type_error("message.timestamp.getTime is not a function")),
    }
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
