# Performance Audit — V-GREEN (Oct 2026)

Quét 201 `await prisma`, 45 route `findMany`, N+1 pattern, index, in-memory state.

## Kết quả tổng quan

| Hạng mục | Trạng thái | Ghi chú |
|---|---|---|
| N+1 query | ✅ Gần hết | `live.ts` đã gộp 1 query + group Map; `operator/revenue` vừa sửa 2 query + group JS |
| Index | ⚠️ 1 thiếu | `ChargingSession` thiếu `(userId, status)` + `transactionId` — vừa thêm |
| Phân trang | ✅ Tốt | 28/45 route có `take`/`skip`; route public đều backward-compat (không `?page` → full) |
| In-memory state | ⚠️ Scale >1 vỡ | `loginAttempts`, `rateLimitMap`, OCPP `transactions`/`lastMeterWh` |
| Cache | ✅ Đủ | Redis `getOrSet` fail-open; revenue/report 60s; tariff invalidate đúng chỗ |
| Response size | ⚠️ 3 route | `webhooks`, `apikeys`, `stations/[id]/slots` trả full (ADMIN/small nên OK tạm) |
| OCPP scale | ⚠️ 1 process | `ConnectionManager` Map + `transactions` Map — CSMS chỉ chạy 1 instance |

## Chi tiết

### ✅ Đã đúng

- **Phân trang**: `invoices`, `reservations`, `sessions`, `notifications`, `maintenance`, `loyalty` đều `take`/`skip` hoặc `?page` backward-compat. `take` cap ≤100.
- **N+1**: `live.ts` 1 query `chargingSession.findMany(status:"ACTIVE")` + group Map theo slotId; `operator/revenue` vừa đổi thành 2 query + group JS; `admin/revenue` cache Redis.
- **Index**: `Reservation(slotId, status, startTime)` + `(userId, startTime)`; `Invoice(userId, status)` + `(status, paidAt)` vừa thêm; `Notification(userId, read)`; `AgentIntent(status, expiresAt)`; `AuditLog(actorId, createdAt)`; `WalletTransaction(userId)`.
- **Cache**: `cache.ts` `getOrSet` fail-open (Redis lỗi vẫn trả data); `invalidateTariffCache` khi POST/PUT tariff; revenue cache key theo `period`.

### ⚠️ Cần fix khi scale

| Bottleneck | File | Query hiện tại | Sau fix | Ngưỡng vỡ |
|---|---|---|---|---|
| `ChargingSession` thiếu index | `schema.prisma:186` | `(status)` | + `(userId, status)`, `(transactionId)` | List sessions user + OCPP txn lookup seq scan >10k |
| In-memory rate limit | `middleware.ts:34`, `auth.ts:125` | `Map` local | Redis `INCR` + `EXPIRE` | >1 instance Next.js |
| OCPP in-memory txn | `handlers.ts:25-27` | `transactions`, `lastMeterWh` `Map` | Redis hoặc persist `lastMeterWh` vào `ChargingSession` | >1 CSMS instance hoặc restart mất meter cuối |
| Live SSE poll 5s | `admin/live/stream/route.ts` | 4 query × mỗi 5s × mỗi admin | Push-based (EventBus) hoặc poll 15s | ~10 admin đồng thời = 4800 query/phút |
| `webhooks`/`apikeys` full list | `route.ts` | `findMany` không `take` | `take: 100` | >100 webhook/apikey |

### ℹ️ Query phức tạp nhưng ổn

- `reservations.POST` conflict check `findFirst` OR 3 điều kiện — đúng chuẩn, DB còn chặn bằng exclusion constraint `reservation_no_overlap` (btree_gist) làm safety-net.
- `invoice.pay` tx: claim `updateMany` + wallet + voucher + loyalty — atomic, ~5 query/invoice, OK.
- `cronTick` select `id, userId, startTime` chỉ cần — không include station/slot nặng.

## Đã sửa trong đợt này

- `ChargingSession` thêm `@@index([userId, status])` + `@@index([transactionId])` — migration `20261004_add_session_indexes`.
- `operator/revenue` bỏ N+1 (2 query + group), daily 7→1 query — đã commit trước.

## Đề xuất thứ tự

1. **Migrate index** (nhỏ): `prisma migrate deploy` apply 2 migration mới.
2. **Khi scale >1 instance** (vỡ): chuyển `rateLimitMap`, `loginAttempts`, OCPP `transactions`/`lastMeterWh` sang Redis (`src/lib/redis.ts` có client sẵn).
3. **Khi >5 admin xem live** (nặng): đổi SSE poll 5s → EventBus push khi có event (session start/stop) hoặc tăng interval 15s.
4. **Khi webhook >100** (ít xảy ra): `take: 100` + `?page` như route khác.

→ Audit xong. Prompt 6 (deadcode) tiếp.
