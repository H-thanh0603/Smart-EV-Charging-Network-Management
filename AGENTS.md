<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This repo runs Next.js 16 + React 19 + Prisma 7. Dynamic route `params` are `Promise<...>`, and APIs/conventions differ from older Next.js versions. Read `node_modules/next/dist/docs/` before writing Next.js-specific code and heed deprecation notices.
<!-- END:nextjs-agent-rules -->

## Subfolder Rules
- API handlers & money-path concurrency: [src/app/api/AGENTS.md](src/app/api/AGENTS.md)
- OCPP & `rust-anything` native ports: [src/ocpp/AGENTS.md](src/ocpp/AGENTS.md)

## Verification Commands
```bash
npm run lint           # ESLint (no-explicit-any is error in src/lib, src/app/api, src/ocpp)
npm run typecheck      # tsc --noEmit (src/) + tsconfig.check.json (tests/, scripts/)
npm run openapi:check  # verifies docs/api/openapi.yaml matches src/app/api/**/route.ts
npm test               # node:test via tsx against PostgreSQL (requires DATABASE_URL)
npm run ocpp:rust:gate && npm run ocpp:rust:parity
```
