<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

<!-- BEGIN:rust-anything-rules -->
## rust-anything OCPP port

`rust/ocpp-core-rs` ports `parseTelemetry`/`parseMeterWh`; `rust/ocpp-state-rs` ports all exports of `src/ocpp/state-machine.ts`, including the clock-dependent state helpers through `record --pin-clock`. When re-recording behavior, set `RUST_ANYTHING_MODE=old` so the recorder measures the TypeScript original, set a test `DATABASE_URL` because importing `handlers.ts` initializes Prisma, and load both tsx hooks by absolute path (`node_modules/tsx/dist/esm/index.mjs` with `--import`, plus `node_modules/tsx/dist/cjs/index.cjs` with `--require`); bare `--import=tsx` fails from rust-anything's temporary directory. `rust/ocpp-state-rs/index.cjs` has two deliberate post-`refresh` patches: dynamic wire objects/arrays pass through `revive`, and `createChargePointState` uses the JSON binding path so `$map`/`$date` markers become real `Map`/`Date` values; reapply those patches if `rust-anything refresh` regenerates the file.
<!-- END:rust-anything-rules -->
