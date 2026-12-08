# V-GREEN Smart EV Charging Network Management

EV charging network management platform built with Next.js 16, React 19, Prisma 7, PostgreSQL, Redis/BullMQ, OCPP 1.6J (`ws`), and Rust N-API accelerators (`rust-anything`).

## Architecture

- **Web App & API (`src/`)**: Next.js 16 App Router (90 API route files across Auth, Stations, Slots, Reservations, Sessions, Invoices, Wallet, VNPay, Loyalty, Vouchers, Maintenance, Operator Portal, Admin Dashboard, Agent `/api/v1/*`).
- **OCPP 1.6J Server (`src/ocpp/`, `scripts/ocpp-server.ts`)**: WebSocket/mTLS CSMS server with Rust N-API ports (`rust/ocpp-{core,state,buffer}-rs`).
- **Database & Cache**: PostgreSQL 16 (Prisma 7 + `@prisma/adapter-pg`, GiST reservation exclusion constraint, Wallet `CHECK` constraints, partial unique active-session index) + Redis 7 (refresh-token single-use claims, BullMQ webhooks, cache).
- **Mobile (`mobile/`)**: Standalone Expo 52 / React Native 0.76 client.

## Prerequisites

- Node.js `>=20.19.0` (recommended: Node 22 LTS — see `.nvmrc`)
- PostgreSQL 16+
- Redis 7+
- Rust toolchain (only needed when modifying `src/ocpp/` or building `rust/ocpp-*-rs`)

## Quick Start

```bash
cp .env.example .env
npm ci
npx prisma generate
npx prisma migrate deploy
npx prisma db seed
npm run dev
```

## Verification & Testing

Tests use Node's built-in `node:test` runner via `tsx --test` against PostgreSQL:

```bash
npm run lint            # ESLint
npm run typecheck       # TypeScript (src/, tests/, scripts/)
npm run openapi:check   # Verify docs/api/openapi.yaml matches src/app/api
npm test                # Full unit + Postgres integration suite
```

### OCPP & Rust N-API

```bash
npm run ocpp:server       # Run OCPP 1.6J server (TS)
npm run ocpp:rust:build   # Compile rust/ocpp-{core,state,buffer}-rs
npm run ocpp:rust:gate    # Differential gate against recorded cases
npm run ocpp:rust:parity  # Run OCPP tests with RUST_ANYTHING_MODE=new
npm run ocpp:server:rust  # Run OCPP 1.6J server with Rust bindings enforced
```

### Load & Security Scripts

```bash
k6 run loadtest/api-load.js
npx tsx scripts/security-audit.ts
```

## API Documentation

OpenAPI 3.1 spec: [`docs/api/openapi.yaml`](docs/api/openapi.yaml) (verified against `src/app/api/**/route.ts` via `npm run openapi:check`).

Key endpoints:
- `POST /api/auth/login` — Cookie-based auth (`ev_token` / `ev_refresh`)
- `GET /api/stations` / `GET /api/stations/near` — Station discovery
- `POST /api/reservations/[id]/checkin` & `POST /api/sessions/[id]/start` — Start charging with preauth wallet hold
- `POST /api/sessions/[id]/stop` — Finalize session & atomic auto-capture
- `GET /api/wallet` / `POST /api/wallet/topup` — Wallet balance & VNPay top-up
- `GET /api/health` / `GET /api/health/ready` — Liveness & readiness probes

## Deployment

See [`docs/deployment.md`](docs/deployment.md) and `.env.example` for required environment variables (`DATABASE_URL`, `REDIS_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `OCPP_SECRET`, `CRON_SECRET`).
