<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

<!-- BEGIN:rust-anything-rules -->
## rust-anything OCPP port

`rust/ocpp-core-rs` ports `parseTelemetry`/`parseMeterWh`; `rust/ocpp-state-rs` ports all exports of `src/ocpp/state-machine.ts`, including the clock-dependent state helpers through `record --pin-clock`; `rust/ocpp-buffer-rs` ports the pure buffer transitions in `src/ocpp/offline-buffer-core.ts`, while `src/ocpp/offline-buffer.ts` remains the mutable/logging/Prisma adapter.

Recording rules:

- Re-record with `RUST_ANYTHING_MODE=old` so the recorder measures the TypeScript original rather than the enabled Rust binding.
- Set a test `DATABASE_URL` because importing `handlers.ts` initializes Prisma.
- Load both tsx hooks by absolute path: `node_modules/tsx/dist/esm/index.mjs` with `--import`, plus `node_modules/tsx/dist/cjs/index.cjs` with `--require`; bare `--import=tsx` fails from rust-anything's temporary directory.
- The core crate's unit is the whole `src/ocpp/` directory, so adding or editing any OCPP file makes its recording stale even when the ported parser behavior did not change. Re-record it after OCPP file changes.
- The current core recording uses `--count 300` and an inputs file made by concatenating `rust/ocpp-core-rs/ocpp-cases.jsonl` and `rust/ocpp-core-rs/test-inputs.jsonl`; keep those edge cases when re-recording.

Post-generation patches to reapply if files are regenerated:

- `rust/ocpp-state-rs/index.cjs`: dynamic wire objects/arrays pass through `revive`, and `createChargePointState` uses the JSON binding path so `$map`/`$date` markers become real `Map`/`Date` values.
- `rust/ocpp-buffer-rs/src/js.rs`: generated `is_marker_object` is `pub` so the port can reuse it instead of duplicating the marker list.
- The enabled block in `src/ocpp/offline-buffer-core.ts` has lint/type adjustments (`@ts-expect-error` on the assignment and one eslint suppression for the unavoidable `@ts-ignore`); reapply them if `enable` rewrites the block.
<!-- END:rust-anything-rules -->
