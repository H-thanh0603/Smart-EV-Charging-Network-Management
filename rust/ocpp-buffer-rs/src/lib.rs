//! JS bindings for `src/ocpp/offline-buffer-core.ts`: generated from the signatures in `port.rs` by rust-anything.
//! Regenerate with `rust-anything refresh` after changing them.

use napi_derive::napi;

pub mod js;
pub mod port;
pub mod wire;

#[allow(unused_imports)]
use serde_json::Value;
pub mod utf16;

fn panic_message(payload: &(dyn std::any::Any + Send)) -> String {
    payload
        .downcast_ref::<&str>()
        .map(|s| (*s).to_string())
        .or_else(|| payload.downcast_ref::<String>().cloned())
        .unwrap_or_else(|| "unknown panic".into())
}

#[allow(dead_code)]
fn run<T>(f: impl FnOnce() -> Result<T, String>) -> napi::Result<T> {
    match std::panic::catch_unwind(std::panic::AssertUnwindSafe(f)) {
        Ok(result) => result.map_err(napi::Error::from_reason),
        Err(payload) => Err(napi::Error::from_reason(format!(
            "Rust panic: {}",
            panic_message(&*payload)
        ))),
    }
}

/// `appendBufferedMessage`.
#[napi(js_name = "appendBufferedMessage")]
pub fn append_buffered_message(state: String, input: String) -> napi::Result<String> {
    run(move || {
        let state = crate::js::from_json(&state)?;
        let input = crate::js::from_json(&input)?;
        let out = port::append_buffered_message(state, input)?;
        crate::js::to_json(&out)
    })
}

/// `flushBufferedMessages`.
#[napi(js_name = "flushBufferedMessages")]
pub fn flush_buffered_messages(state: String, charge_point_id: String) -> napi::Result<String> {
    run(move || {
        let state = crate::js::from_json(&state)?;
        let out = port::flush_buffered_messages(state, charge_point_id)?;
        crate::js::to_json(&out)
    })
}

/// `rebufferBufferedMessage`.
#[napi(js_name = "rebufferBufferedMessage")]
pub fn rebuffer_buffered_message(state: String, message: String) -> napi::Result<String> {
    run(move || {
        let state = crate::js::from_json(&state)?;
        let message = crate::js::from_json(&message)?;
        let out = port::rebuffer_buffered_message(state, message)?;
        crate::js::to_json(&out)
    })
}

/// `calculateBufferedMessageStats`.
#[napi(js_name = "calculateBufferedMessageStats")]
pub fn calculate_buffered_message_stats(state: String, now_ms: f64) -> napi::Result<String> {
    run(move || {
        let state = crate::js::from_json(&state)?;
        let out = port::calculate_buffered_message_stats(state, now_ms)?;
        crate::js::to_json(&out)
    })
}

/// `snapshotBufferedMessages`.
#[napi(js_name = "snapshotBufferedMessages")]
pub fn snapshot_buffered_messages(state: String) -> napi::Result<String> {
    run(move || {
        let state = crate::js::from_json(&state)?;
        let out = port::snapshot_buffered_messages(state)?;
        crate::js::to_json(&out)
    })
}

// ---- the binary wire ------------------------------------------------------------------------

type WireBuffers = (
    napi::bindgen_prelude::Uint8Array,
    napi::bindgen_prelude::Uint8Array,
    napi::bindgen_prelude::Uint32Array,
);

thread_local! {
    static WIRE: std::cell::RefCell<Option<WireBuffers>> = const { std::cell::RefCell::new(None) };
    static PENDING: std::cell::RefCell<Vec<u8>> = const { std::cell::RefCell::new(Vec::new()) };
    static SCRATCH: std::cell::RefCell<Vec<u8>> = const { std::cell::RefCell::new(Vec::new()) };
}

/// Registers the argument, result and argument-length buffers `index.cjs` uses.
#[napi(js_name = "rustAnythingWireInit")]
pub fn rust_anything_wire_init(
    input: napi::bindgen_prelude::Uint8Array,
    output: napi::bindgen_prelude::Uint8Array,
    len: napi::bindgen_prelude::Uint32Array,
) {
    WIRE.with(|w| *w.borrow_mut() = Some((input, output, len)));
}

/// Copies a result that did not fit into the (now larger) result buffer.
#[napi(js_name = "rustAnythingWireFlush")]
pub fn rust_anything_wire_flush() -> f64 {
    let bytes = PENDING.with(|p| std::mem::take(&mut *p.borrow_mut()));
    WIRE.with(|w| {
        let mut w = w.borrow_mut();
        let Some((_, output, _)) = w.as_mut() else {
            return -1.0;
        };
        // SAFETY: the call is synchronous; JS does not touch `output` until it returns.
        let out = unsafe { output.as_mut() };
        let n = bytes.len().min(out.len());
        out[..n].copy_from_slice(&bytes[..n]);
        n as f64
    })
}

/// Reads the argument bytes (`wLen[0]` of them), runs `f`, and writes its result; a negative
/// return is the size of a result that did not fit, kept for `rustAnythingWireFlush`.
fn wire_io(
    f: impl FnOnce(&mut wire::Reader, &mut wire::Writer) -> Result<(), String>,
) -> napi::Result<f64> {
    WIRE.with(|cell| {
        let mut guard = cell.borrow_mut();
        let Some((input, output, len)) = guard.as_mut() else {
            return Err(napi::Error::from_reason(
                "rust-anything: the wire buffers are not registered",
            ));
        };
        let len = (len.first().copied().unwrap_or(0) as usize).min(input.len());
        let mut w = wire::Writer(SCRATCH.with(|s| std::mem::take(&mut *s.borrow_mut())));
        w.0.clear();
        let result = run(|| f(&mut wire::Reader::new(&input[..len]), &mut w));
        let keep = |w: wire::Writer| SCRATCH.with(|s| *s.borrow_mut() = w.0);
        match result {
            // A result of another shape than the TS type: JS runs the call through JSON.
            Err(e) if e.reason.starts_with(wire::MISMATCH) => {
                keep(w);
                return Ok(f64::NAN);
            }
            Err(e) => {
                keep(w);
                let mut m = wire::Writer::default();
                m.string16(&e.reason);
                // SAFETY: the call is synchronous; JS does not touch `output` until it returns.
                let out = unsafe { output.as_mut() };
                if m.0.len() > out.len() {
                    return Err(e);
                }
                out[..m.0.len()].copy_from_slice(&m.0);
                return Ok(f64::INFINITY);
            }
            Ok(()) => {}
        }
        // SAFETY: the call is synchronous; JS does not touch `output` until it returns.
        let out = unsafe { output.as_mut() };
        let n = w.0.len();
        if n > out.len() {
            PENDING.with(|p| *p.borrow_mut() = w.0);
            return Ok(-(n as f64));
        }
        out[..n].copy_from_slice(&w.0);
        keep(w);
        Ok(n as f64)
    })
}

static S_APPEND_BUFFERED_MESSAGE_0: wire::Schema = wire::Schema::Dyn;
static S_APPEND_BUFFERED_MESSAGE_1: wire::Schema = wire::Schema::Dyn;
static S_APPEND_BUFFERED_MESSAGE_OUT: wire::Schema = wire::Schema::Obj(&[
    (
        "state",
        wire::Schema::List(&wire::Schema::Obj(&[
            ("chargePointId", wire::Schema::Str16),
            ("action", wire::Schema::Str16),
            ("payload", wire::Schema::Dyn),
            ("timestamp", wire::Schema::Dyn),
            ("retries", wire::Schema::Num),
        ])),
    ),
    (
        "dropped",
        wire::Schema::OptJs(&wire::Schema::Obj(&[
            ("chargePointId", wire::Schema::Str16),
            ("action", wire::Schema::Str16),
            ("payload", wire::Schema::Dyn),
            ("timestamp", wire::Schema::Dyn),
            ("retries", wire::Schema::Num),
        ])),
    ),
]);

/// `appendBufferedMessage` over the binary wire.
#[napi(js_name = "appendBufferedMessageWire")]
pub fn append_buffered_message_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let state: serde_json::Value = wire::read_value(r, &S_APPEND_BUFFERED_MESSAGE_0)?;
        let input: serde_json::Value = wire::read_value(r, &S_APPEND_BUFFERED_MESSAGE_1)?;
        let out = &port::append_buffered_message(state, input)?;
        wire::write_value(w, out, &S_APPEND_BUFFERED_MESSAGE_OUT)?;
        Ok(())
    })
}

static S_FLUSH_BUFFERED_MESSAGES_0: wire::Schema = wire::Schema::Dyn;
static S_FLUSH_BUFFERED_MESSAGES_OUT: wire::Schema = wire::Schema::Obj(&[
    (
        "state",
        wire::Schema::List(&wire::Schema::Obj(&[
            ("chargePointId", wire::Schema::Str16),
            ("action", wire::Schema::Str16),
            ("payload", wire::Schema::Dyn),
            ("timestamp", wire::Schema::Dyn),
            ("retries", wire::Schema::Num),
        ])),
    ),
    (
        "messages",
        wire::Schema::List(&wire::Schema::Obj(&[
            ("chargePointId", wire::Schema::Str16),
            ("action", wire::Schema::Str16),
            ("payload", wire::Schema::Dyn),
            ("timestamp", wire::Schema::Dyn),
            ("retries", wire::Schema::Num),
        ])),
    ),
]);

/// `flushBufferedMessages` over the binary wire.
#[napi(js_name = "flushBufferedMessagesWire")]
pub fn flush_buffered_messages_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let state: serde_json::Value = wire::read_value(r, &S_FLUSH_BUFFERED_MESSAGES_0)?;
        let charge_point_id: String = r.string16()?;
        let out = &port::flush_buffered_messages(state, charge_point_id)?;
        wire::write_value(w, out, &S_FLUSH_BUFFERED_MESSAGES_OUT)?;
        Ok(())
    })
}

static S_REBUFFER_BUFFERED_MESSAGE_0: wire::Schema = wire::Schema::Dyn;
static S_REBUFFER_BUFFERED_MESSAGE_1: wire::Schema = wire::Schema::Dyn;
static S_REBUFFER_BUFFERED_MESSAGE_OUT: wire::Schema = wire::Schema::Obj(&[
    (
        "state",
        wire::Schema::List(&wire::Schema::Obj(&[
            ("chargePointId", wire::Schema::Str16),
            ("action", wire::Schema::Str16),
            ("payload", wire::Schema::Dyn),
            ("timestamp", wire::Schema::Dyn),
            ("retries", wire::Schema::Num),
        ])),
    ),
    (
        "dropped",
        wire::Schema::OptJs(&wire::Schema::Obj(&[
            ("chargePointId", wire::Schema::Str16),
            ("action", wire::Schema::Str16),
            ("payload", wire::Schema::Dyn),
            ("timestamp", wire::Schema::Dyn),
            ("retries", wire::Schema::Num),
        ])),
    ),
]);

/// `rebufferBufferedMessage` over the binary wire.
#[napi(js_name = "rebufferBufferedMessageWire")]
pub fn rebuffer_buffered_message_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let state: serde_json::Value = wire::read_value(r, &S_REBUFFER_BUFFERED_MESSAGE_0)?;
        let message: serde_json::Value = wire::read_value(r, &S_REBUFFER_BUFFERED_MESSAGE_1)?;
        let out = &port::rebuffer_buffered_message(state, message)?;
        wire::write_value(w, out, &S_REBUFFER_BUFFERED_MESSAGE_OUT)?;
        Ok(())
    })
}

static S_CALCULATE_BUFFERED_MESSAGE_STATS_0: wire::Schema = wire::Schema::Dyn;
static S_CALCULATE_BUFFERED_MESSAGE_STATS_OUT: wire::Schema = wire::Schema::Obj(&[
    ("size", wire::Schema::Num),
    ("oldestMs", wire::Schema::OptJs(&wire::Schema::Num)),
    ("byAction", wire::Schema::Map16(&wire::Schema::Num)),
]);

/// `calculateBufferedMessageStats` over the binary wire.
#[napi(js_name = "calculateBufferedMessageStatsWire")]
pub fn calculate_buffered_message_stats_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let state: serde_json::Value = wire::read_value(r, &S_CALCULATE_BUFFERED_MESSAGE_STATS_0)?;
        let now_ms: f64 = r.f64()?;
        let out = &port::calculate_buffered_message_stats(state, now_ms)?;
        wire::write_value(w, out, &S_CALCULATE_BUFFERED_MESSAGE_STATS_OUT)?;
        Ok(())
    })
}

static S_SNAPSHOT_BUFFERED_MESSAGES_0: wire::Schema = wire::Schema::Dyn;
static S_SNAPSHOT_BUFFERED_MESSAGES_OUT: wire::Schema = wire::Schema::List(&wire::Schema::Obj(&[
    ("chargePointId", wire::Schema::Str16),
    ("action", wire::Schema::Str16),
    ("payload", wire::Schema::Dyn),
    ("timestamp", wire::Schema::Dyn),
    ("retries", wire::Schema::Num),
]));

/// `snapshotBufferedMessages` over the binary wire.
#[napi(js_name = "snapshotBufferedMessagesWire")]
pub fn snapshot_buffered_messages_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let state: serde_json::Value = wire::read_value(r, &S_SNAPSHOT_BUFFERED_MESSAGES_0)?;
        let out = &port::snapshot_buffered_messages(state)?;
        wire::write_value(w, out, &S_SNAPSHOT_BUFFERED_MESSAGES_OUT)?;
        Ok(())
    })
}
