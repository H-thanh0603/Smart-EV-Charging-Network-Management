# Deadcode Audit — V-GREEN (Oct 2026)

Quét export không dùng, file orphan, deps thừa, TODO sót lại.

## Kết quả

| Loại | Số lượng | Chi tiết |
|---|---|---|
| File orphan | 3 đã xoá | `pagination.ts` (302), `request-id.ts` (146), `batch.ts` (360) — 808 dòng |
| Function unused | 0 | Mọi export `function/const` đều có ≥1 use (verify thủ công: `computeEnergyCost`, `estimateSessionCost`, `warmCache`, `delPattern` đều được gọi) |
| Deps unused | 0 | `depcheck` báo 20 "unused" đều false positive — `html5-qrcode`, `web-push` dùng dynamic `import()`; `react-dom`, `@types/*`, `tailwindcss` là Next toolchain |
| TODO/FIXME | 1 | `src/app/driver/vehicles/page.tsx:212` — placeholder VIN, không phải deadcode |
| API duplicate | 0 | `/api/v1/*` và `/api/*` không trùng chức năng — v1 là agent/propose layer |
| Script mồ côi | 3 giữ | `analyze-performance.ts`, `ocpp-simulator.ts`, `security-audit.ts` — standalone tool, không cần import |

## Đã xoá

- `src/lib/pagination.ts` — 302 dòng, không file nào `import`
- `src/lib/request-id.ts` — 146 dòng, không ai dùng middleware/requestId helper
- `src/lib/batch.ts` — 360 dòng, không ai gọi `handleBatchRequest`/`BATCH_ACTIONS`

Verify: `npx tsc --noEmit` sạch sau khi xoá.

## Giữ lại (không phải deadcode)

- `src/lib/sla.ts`, `src/lib/onboarding.ts`, `src/lib/dispute.ts`, `src/lib/einvoice.ts` — export nhiều type/hàm cho route tương ứng
- `src/lib/cache.ts` `warmCache`, `delPattern`, `getStats` — dùng trong cache management route/script (không phải route chính)
- `scripts/ocpp-simulator.ts`, `security-audit.ts` — tool standalone chạy thủ công

## Lưu ý

`src/lib/cache.ts` export nhiều helper (`set`, `del`, `delPattern`, `getStats`, `isReady`, `close`, `warmCache`) — một số chỉ dùng nội bộ hoặc cho admin/debug. Giữ nguyên vì đã làm thành module cache hoàn chỉnh, xoá từng cái phá API.

→ Audit xong. Prompt 7 (production) tiếp.
