use ocpp_buffer_rs::port::{append_buffered_message, rebuffer_buffered_message};
use serde_json::{Value, json};

fn sample_msg(id: &str, retries: i64) -> Value {
    json!({
        "chargePointId": id,
        "action": "MeterValues",
        "payload": { "meter": 100 },
        "timestamp": { "$date": "2026-01-01T00:00:00.000Z" },
        "retries": retries,
    })
}

#[test]
fn rebuffer_enforces_max_buffer_size() {
    let full: Vec<Value> = (0..10_000)
        .map(|i| sample_msg(&format!("cp-{i}"), 0))
        .collect();
    let res = rebuffer_buffered_message(Value::Array(full), sample_msg("cp-retry", 1))
        .expect("rebuffer at capacity succeeds");
    let next = res["state"].as_array().expect("state array");
    assert_eq!(next.len(), 10_000);
    assert_eq!(res["dropped"]["chargePointId"], json!("cp-0"));
    assert_eq!(next.last().unwrap()["chargePointId"], json!("cp-retry"));
    assert_eq!(next.last().unwrap()["retries"].as_f64(), Some(2.0));
}

#[test]
fn rebuffer_drops_message_at_max_retries() {
    let state = Value::Array(vec![sample_msg("cp-1", 0)]);
    let res =
        rebuffer_buffered_message(state, sample_msg("cp-2", 3)).expect("max retries drop succeeds");
    assert_eq!(res["state"].as_array().unwrap().len(), 1);
    assert_eq!(res["dropped"]["chargePointId"], json!("cp-2"));
}

#[test]
fn append_evicts_oldest_at_capacity() {
    let full: Vec<Value> = (0..10_000)
        .map(|i| sample_msg(&format!("cp-{i}"), 0))
        .collect();
    let res = append_buffered_message(
        Value::Array(full),
        json!({
            "chargePointId": "cp-new",
            "action": "StopTransaction",
            "payload": {},
            "timestamp": { "$date": "2026-01-01T00:00:00.000Z" },
        }),
    )
    .expect("append at capacity succeeds");
    assert_eq!(res["state"].as_array().unwrap().len(), 10_000);
    assert_eq!(res["dropped"]["chargePointId"], json!("cp-0"));
}
