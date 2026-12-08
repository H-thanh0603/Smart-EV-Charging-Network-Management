# OCPP & Rust N-API Rules (`src/ocpp/`)

## WebSocket Connection & State
- Register `ws.on("message")` synchronously in `wss.on("connection")` and gate frame handling on `readyPromise` so immediate `BootNotification` frames are never dropped while DB lookups run.
- Always enforce active-session uniqueness inside `prisma.$transaction` (backed by Postgres partial unique index `charging_session_one_active_per_slot`).

## `rust-anything` Native Ports (`rust/ocpp-{core,state,buffer}-rs`)
- `rust/ocpp-core-rs` covers `parseTelemetry`/`parseMeterWh` (unit: `src/ocpp/` — editing **any** file in `src/ocpp/` invalidates its recording).
- `rust/ocpp-state-rs` covers `src/ocpp/state-machine.ts`.
- `rust/ocpp-buffer-rs` covers `src/ocpp/offline-buffer-core.ts`; `offline-buffer.ts` stays in TS as the mutable/Prisma adapter.

### Required Commands After Any `src/ocpp/` Edit
```bash
npm run ocpp:rust:record:core    # or :state / :buffer / scripts/ocpp-rust-record.sh all
npm run ocpp:rust:build
npm run ocpp:rust:gate
npm run ocpp:rust:parity         # runs OCPP tests with RUST_ANYTHING_MODE=new (no silent TS fallback)
```

### Post-Generation Patch Invariants (Verify If Regenerating Bridges)
1. `rust/ocpp-state-rs/index.cjs`: dynamic values pass through `revive`, and `createChargePointState` uses the JSON binding path so `$map`/`$date` become real `Map`/`Date` instances.
2. `rust/ocpp-buffer-rs/src/js.rs`: `is_marker_object` remains `pub` for reuse in `port.rs`.
3. Bridge headers in `src/ocpp/{state-machine,offline-buffer-core}.ts` keep `eslint-disable-next-line @typescript-eslint/ban-ts-comment` + `@ts-expect-error` so `npm run lint` stays at 0 errors.
