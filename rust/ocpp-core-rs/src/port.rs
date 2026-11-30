//! The Rust port of the pure OCPP core functions in `src/ocpp/`.

#![forbid(unsafe_code)]

use serde_json::{Map, Value};

use crate::js::{as_number, number, number_to_string};

/// Port of `parseTelemetry` (`src/ocpp/handlers.ts:429`).
pub fn parse_telemetry(payload: serde_json::Value) -> Result<serde_json::Value, String> {
    let mut energy_wh: Option<f64> = None;
    let mut power_kw: Option<f64> = None;
    let mut soc_percent: Option<f64> = None;
    let mut voltage_v: Option<f64> = None;
    let mut current_a: Option<f64> = None;

    if let Some(values) = property(&payload, "meterValue").and_then(Value::as_array) {
        for mv in values {
            let Some(samples) = property(mv, "sampledValue").and_then(Value::as_array) else {
                continue;
            };
            for sample in samples {
                let Some(raw_value) = property(sample, "value") else {
                    continue;
                };
                let v = js_number(raw_value);
                if !v.is_finite() {
                    continue;
                }

                let measurand = property(sample, "measurand");
                let use_default_measurand = measurand.is_none_or(|m| !js_truthy(m));
                let is_energy = if use_default_measurand {
                    true
                } else {
                    strict_string_eq(measurand.unwrap(), "Energy.Active.Import.Register")
                };
                let is_power = !use_default_measurand
                    && strict_string_eq(measurand.unwrap(), "Power.Active.Import");
                let is_soc = !use_default_measurand && strict_string_eq(measurand.unwrap(), "SoC");
                let is_voltage =
                    !use_default_measurand && strict_string_eq(measurand.unwrap(), "Voltage");
                let is_current = !use_default_measurand
                    && strict_string_eq(measurand.unwrap(), "Current.Import");

                if is_energy {
                    let unit = property(sample, "unit");
                    let wh = if unit.is_none_or(|u| !js_truthy(u))
                        || strict_string_eq(unit.unwrap(), "Wh")
                    {
                        v
                    } else if strict_string_eq(unit.unwrap(), "kWh") {
                        v * 1000.0
                    } else {
                        f64::NAN
                    };
                    if wh.is_finite() {
                        energy_wh = Some(wh);
                    }
                } else if is_power {
                    let unit = property(sample, "unit");
                    let kw = if strict_string_eq(unit.unwrap_or(&Value::Null), "kW") {
                        v
                    } else if unit.is_none_or(|u| !js_truthy(u))
                        || strict_string_eq(unit.unwrap(), "W")
                    {
                        v / 1000.0
                    } else {
                        f64::NAN
                    };
                    if kw.is_finite() {
                        power_kw = Some(kw);
                    }
                } else if is_soc {
                    soc_percent = Some(v);
                } else if is_voltage {
                    voltage_v = Some(v);
                } else if is_current {
                    current_a = Some(v);
                }
            }
        }
    }

    let mut out = Map::new();
    out.insert("energyWh".to_string(), optional_number(energy_wh));
    out.insert("powerKw".to_string(), optional_number(power_kw));
    out.insert("socPercent".to_string(), optional_number(soc_percent));
    out.insert("voltageV".to_string(), optional_number(voltage_v));
    out.insert("currentA".to_string(), optional_number(current_a));
    Ok(Value::Object(out))
}

/// Port of `parseMeterWh` (`src/ocpp/handlers.ts:462`).
pub fn parse_meter_wh(payload: serde_json::Value) -> Result<Option<f64>, String> {
    let telemetry = parse_telemetry(payload)?;
    Ok(telemetry.get("energyWh").and_then(as_number))
}

/// Port of `mapOcppStatus` (`src/ocpp/state-machine.ts:62`).
pub fn map_ocpp_status(ocpp_status: String) -> Result<String, String> {
    Ok(match ocpp_status.as_str() {
        "Available" => "Available",
        "Preparing" => "Preparing",
        "Charging" => "Charging",
        "SuspendedEV" => "SuspendedEV",
        "SuspendedEVSE" => "SuspendedEVSE",
        "Finishing" => "Finishing",
        "Faulted" => "Faulted",
        "Unavailable" => "Unavailable",
        "Reserved" => "Reserved",
        _ => "Available",
    }
    .to_string())
}

/// Port of `validateTransition` (`src/ocpp/state-machine.ts:81`).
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
        "SuspendedEV" => matches!(
            next.as_str(),
            "Charging" | "Finishing" | "Faulted" | "Unavailable"
        ),
        "SuspendedEVSE" => matches!(
            next.as_str(),
            "Charging" | "Finishing" | "Faulted" | "Unavailable"
        ),
        "Finishing" => matches!(next.as_str(), "Available" | "Faulted" | "Unavailable"),
        "Faulted" => matches!(next.as_str(), "Unavailable" | "Available"),
        "Unavailable" => matches!(next.as_str(), "Available" | "Faulted"),
        "Reserved" => matches!(next.as_str(), "Available" | "Faulted" | "Unavailable"),
        _ => false,
    };
    Ok(valid.then_some(next))
}

fn optional_number(value: Option<f64>) -> Value {
    value.map(number).unwrap_or(Value::Null)
}

fn property<'a>(value: &'a Value, key: &str) -> Option<&'a Value> {
    match value {
        Value::Object(o) if !is_scalar_marker(o) => o.get(key),
        _ => None,
    }
}

fn is_scalar_marker(o: &Map<String, Value>) -> bool {
    o.len() == 1
        && (o.contains_key("$undefined")
            || o.contains_key("$num")
            || o.contains_key("$utf16")
            || o.contains_key("$bigint"))
}

fn strict_string_eq(value: &Value, expected: &str) -> bool {
    matches!(value, Value::String(s) if s == expected)
}

fn js_truthy(value: &Value) -> bool {
    match value {
        Value::Null => false,
        Value::Bool(b) => *b,
        Value::Number(n) => n.as_f64().is_some_and(|x| x != 0.0 && !x.is_nan()),
        Value::String(s) => !s.is_empty(),
        Value::Array(_) => true,
        Value::Object(o) => {
            if o.len() == 1 && o.get("$undefined") == Some(&Value::Bool(true)) {
                false
            } else if let Some(x) = as_number(value) {
                x != 0.0 && !x.is_nan()
            } else if o.len() == 1 && o.contains_key("$utf16") {
                o.get("$utf16")
                    .and_then(Value::as_array)
                    .is_some_and(|units| !units.is_empty())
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
        Value::Object(o) => {
            if o.len() == 1 && o.get("$undefined") == Some(&Value::Bool(true)) {
                f64::NAN
            } else {
                as_number(value).unwrap_or(f64::NAN)
            }
        }
    }
}

fn js_array_number(items: &[Value]) -> f64 {
    let mut text = String::new();
    append_array_join(items, &mut text);
    js_number_from_string(&text)
}

fn append_array_join(items: &[Value], text: &mut String) {
    for (index, item) in items.iter().enumerate() {
        if index > 0 {
            text.push(',');
        }
        append_joined_value(item, text);
    }
}

fn append_joined_value(value: &Value, text: &mut String) {
    match value {
        Value::Null => {}
        Value::Bool(b) => text.push_str(if *b { "true" } else { "false" }),
        Value::Number(n) => text.push_str(&number_to_string(n.as_f64().unwrap_or(f64::NAN))),
        Value::String(s) => text.push_str(s),
        Value::Array(items) => append_array_join(items, text),
        Value::Object(_) => {
            if is_undefined_marker(value) {
                // Array.prototype.join serializes undefined like null: an empty slot.
            } else if let Some(x) = as_number(value) {
                text.push_str(&number_to_string(x));
            } else if let Some(units) = value
                .as_object()
                .filter(|o| o.len() == 1)
                .and_then(|o| o.get("$utf16"))
                .and_then(Value::as_array)
            {
                let units: Vec<u16> = units
                    .iter()
                    .map(|u| {
                        u.as_u64()
                            .and_then(|u| u16::try_from(u).ok())
                            .unwrap_or(0xFFFD)
                    })
                    .collect();
                text.push_str(&String::from_utf16_lossy(&units));
            } else {
                text.push_str("[object Object]");
            }
        }
    }
}

fn is_undefined_marker(value: &Value) -> bool {
    value
        .as_object()
        .is_some_and(|o| o.len() == 1 && o.get("$undefined") == Some(&Value::Bool(true)))
}

fn js_number_from_string(input: &str) -> f64 {
    let s = trim_js_whitespace(input);
    if s.is_empty() {
        return 0.0;
    }
    match s {
        "Infinity" | "+Infinity" => return f64::INFINITY,
        "-Infinity" => return f64::NEG_INFINITY,
        _ => {}
    }

    if let Some(hex) = s.strip_prefix("0x").or_else(|| s.strip_prefix("0X")) {
        return parse_radix(hex, 16);
    }
    if let Some(binary) = s.strip_prefix("0b").or_else(|| s.strip_prefix("0B")) {
        return parse_radix(binary, 2);
    }
    if let Some(octal) = s.strip_prefix("0o").or_else(|| s.strip_prefix("0O")) {
        return parse_radix(octal, 8);
    }

    if valid_js_decimal(s) {
        s.parse::<f64>().unwrap_or(f64::NAN)
    } else {
        f64::NAN
    }
}

fn parse_radix(digits: &str, radix: u32) -> f64 {
    if digits.is_empty() || !digits.chars().all(|c| c.is_digit(radix)) {
        return f64::NAN;
    }
    let mut out = 0.0;
    for c in digits.chars() {
        out = out * radix as f64 + c.to_digit(radix).unwrap_or(0) as f64;
    }
    out
}

fn valid_js_decimal(s: &str) -> bool {
    let bytes = s.as_bytes();
    let mut at = 0;
    if matches!(bytes.get(at), Some(b'+' | b'-')) {
        at += 1;
    }

    let mut integer_digits = 0;
    while matches!(bytes.get(at), Some(b'0'..=b'9')) {
        at += 1;
        integer_digits += 1;
    }

    let mut fraction_digits = 0;
    if bytes.get(at) == Some(&b'.') {
        at += 1;
        while matches!(bytes.get(at), Some(b'0'..=b'9')) {
            at += 1;
            fraction_digits += 1;
        }
    }

    if integer_digits + fraction_digits == 0 {
        return false;
    }

    if matches!(bytes.get(at), Some(b'e' | b'E')) {
        at += 1;
        if matches!(bytes.get(at), Some(b'+' | b'-')) {
            at += 1;
        }
        let exponent_start = at;
        while matches!(bytes.get(at), Some(b'0'..=b'9')) {
            at += 1;
        }
        if at == exponent_start {
            return false;
        }
    }

    at == bytes.len()
}

fn trim_js_whitespace(s: &str) -> &str {
    s.trim_matches(is_js_whitespace)
}

fn is_js_whitespace(c: char) -> bool {
    matches!(
        c,
        '\t' | '\n' | '\u{000B}' | '\u{000C}' | '\r' | ' ' | '\u{00A0}' | '\u{1680}' | '\u{2000}'
            ..='\u{200A}'
                | '\u{2028}'
                | '\u{2029}'
                | '\u{202F}'
                | '\u{205F}'
                | '\u{3000}'
                | '\u{FEFF}'
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn telemetry_converts_units() {
        let input = json!({"meterValue":[{"sampledValue":[
            {"value":"900","unit":"Wh","measurand":"Energy.Active.Import.Register"},
            {"value":"52","unit":"kW","measurand":"Power.Active.Import"},
            {"value":"80","unit":"Percent","measurand":"SoC"},
            {"value":"230","measurand":"Voltage"},
            {"value":"16","measurand":"Current.Import"}
        ]}]});
        let out = parse_telemetry(input).unwrap();
        assert_eq!(out["energyWh"], json!(900));
        assert_eq!(out["powerKw"], json!(52));
        assert_eq!(out["socPercent"], json!(80));
        assert_eq!(out["voltageV"], json!(230));
        assert_eq!(out["currentA"], json!(16));
    }

    #[test]
    fn telemetry_uses_js_number_conversion() {
        let input = json!({"meterValue":[{"sampledValue":[
            {"value":null,"measurand":"SoC"},
            {"value":true,"measurand":"Voltage"},
            {"value":"","measurand":"Current.Import"}
        ]}]});
        let out = parse_telemetry(input).unwrap();
        assert_eq!(out["socPercent"], json!(0));
        assert_eq!(out["voltageV"], json!(1));
        assert_eq!(out["currentA"], json!(0));
    }

    #[test]
    fn ocpp_status_mapping_defaults_to_available() {
        assert_eq!(map_ocpp_status("Charging".into()).unwrap(), "Charging");
        assert_eq!(map_ocpp_status("unknown".into()).unwrap(), "Available");
    }

    #[test]
    fn transition_matrix() {
        assert_eq!(
            validate_transition("Available".into(), "Preparing".into()).unwrap(),
            Some("Preparing".into())
        );
        assert_eq!(
            validate_transition("Available".into(), "Charging".into()).unwrap(),
            None
        );
    }
}
