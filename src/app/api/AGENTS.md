# API Route Rules (`src/app/api/`)

## Handler Contract
- Wrap handlers with `safeRoute` from `@/lib/validation` and parse JSON bodies with `parseOrThrow(req, schema)` (never raw `req.json()`).
- Next.js 16 dynamic route `params` are async: always type `{ params: Promise<{ id: string }> }` and `await params`.
- Enforce auth/RBAC (`requireRole` / `getAuthUser` / `checkApiKey`) **before** any DB lookup so non-authorized callers never learn whether an ID exists (403/401 before 404).
- No explicit `any` in `src/app/api/**` (enforced as ESLint `error`).

## Money, Holds & Concurrency
- All wallet, hold, invoice payment, refund, and dispute payout mutations must execute inside `prisma.$transaction`.
- Lock wallet rows with `SELECT "balance", "heldAmount" FROM "Wallet" WHERE "userId" = ... FOR UPDATE` and check available balance (`balance - heldAmount`), never raw `balance`.
- Guard state transitions with atomic conditional `updateMany` (`UNPAID -> PAID`, `PAID -> REFUNDED`, `PENDING -> SUCCESS/FAILED`, `ACTIVE -> CAPTURED/RELEASED`) so parallel requests cannot double-spend or double-refund.

## API Contract Sync
- Whenever adding, removing, or renaming a `route.ts`, update `docs/api/openapi.yaml` and run `npm run openapi:check`.
