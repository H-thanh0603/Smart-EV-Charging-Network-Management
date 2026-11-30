use ocpp_state_rs::port::{create_charge_point_state, is_charge_point_stale, validate_transition};
use serde_json::json;

#[test]
fn transition_table_matches_ocpp() {
    assert_eq!(
        validate_transition("Available".into(), "Preparing".into()).unwrap(),
        Some("Preparing".into())
    );
    assert_eq!(
        validate_transition("Available".into(), "Charging".into()).unwrap(),
        None
    );
}

#[test]
fn state_creation_is_validated() {
    assert!(create_charge_point_state("CP".into(), f64::INFINITY).is_err());
    let state = create_charge_point_state("CP".into(), 2.0).unwrap();
    assert_eq!(state["connectors"]["$map"].as_array().unwrap().len(), 2);
}

#[test]
fn future_heartbeat_is_not_stale() {
    let state = json!({"lastHeartbeat":{"$date":"2999-01-01T00:00:00.000Z"}});
    assert!(!is_charge_point_stale(state, json!(300000)).unwrap());
}
