#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TARGET="${1:-all}"

export RUST_ANYTHING_MODE=old
export DATABASE_URL="${DATABASE_URL:-postgresql://vgreen:vgreen_secret_2024@localhost:5432/ev_charging_test?schema=public}"

TSX_ESM="$ROOT/node_modules/tsx/dist/esm/index.mjs"
TSX_CJS="$ROOT/node_modules/tsx/dist/cjs/index.cjs"
NODE_HOOK_FLAGS="--import=$TSX_ESM --require=$TSX_CJS"

record_core() {
  local tmp_inputs
  tmp_inputs="$(mktemp)"
  trap 'rm -f "$tmp_inputs"' RETURN
  cat "$ROOT/rust/ocpp-core-rs/ocpp-cases.jsonl" "$ROOT/rust/ocpp-core-rs/test-inputs.jsonl" > "$tmp_inputs"
  NODE_OPTIONS="${NODE_OPTIONS:-} $NODE_HOOK_FLAGS" \
    npx rust-anything record "$ROOT/rust/ocpp-core-rs" --count 300 --inputs "$tmp_inputs"
}

record_state() {
  local tmp_inputs
  tmp_inputs="$(mktemp)"
  trap 'rm -f "$tmp_inputs"' RETURN
  cat "$ROOT/rust/ocpp-state-rs/ocpp-state-cases.jsonl" "$ROOT/rust/ocpp-state-rs/test-inputs.jsonl" > "$tmp_inputs"
  NODE_OPTIONS="${NODE_OPTIONS:-} $NODE_HOOK_FLAGS" \
    npx rust-anything record "$ROOT/rust/ocpp-state-rs" --pin-clock --count 250 --inputs "$tmp_inputs"
}

record_buffer() {
  NODE_OPTIONS="${NODE_OPTIONS:-} $NODE_HOOK_FLAGS" \
    npx rust-anything record "$ROOT/rust/ocpp-buffer-rs" --count 220 \
      --inputs "$ROOT/rust/ocpp-buffer-rs/test-inputs.jsonl"
}

case "$TARGET" in
  core)   record_core ;;
  state)  record_state ;;
  buffer) record_buffer ;;
  all)    record_core; record_state; record_buffer ;;
  *)
    echo "Usage: $0 [core|state|buffer|all]" >&2
    exit 2
    ;;
esac
