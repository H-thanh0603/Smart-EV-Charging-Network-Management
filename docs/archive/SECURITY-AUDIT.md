# Security Audit — V-GREEN (Oct 2026)

Quét 89 route + OCPP WebSocket. Kết luận: **không Critical**, 2 High cần chú ý khi scale, còn lại hardening tốt.

## Kết quả tổng quan

| Hạng mục | Trạng thái | Ghi chú |
|---|---|---|
| Auth coverage | ✅ Đủ | 15 route no-auth đều public-by-design (auth/*, vnpay callback, health, cron secret) |
| IDOR | ✅ Tốt | pay/refund/checkin/notification/apikey đều check ownership |
| Injection | ✅ Tốt | `$queryRaw` chỉ `SELECT 1`; Zod parse body ở route nhạy cảm |
| Secrets | ✅ Tốt | Không hardcode; `env.ts` fail-fast khi thiếu JWT_SECRET |
| Rate limit | ⚠️ OK 1 instance | Middleware 60req/min + login 5/min, in-memory |
| OCPP auth | ✅ Tốt | `x-ocpp-secret` + station exists + rate limit |
| Signature | ✅ Tốt | VNPay dùng `timingSafeEqual`; webhook HMAC |

## Chi tiết

### ✅ Đã đúng (không cần sửa)

- **Auth**: 74/89 route có auth. Route không auth đều hợp lệ:
  - `auth/*` (login/register/refresh/verify) — public by design
  - `payments/vnpay/*` (callback/ipn/return) — verify signature, không cần login
  - `health/ready`, `health` — probe phải public
  - `cron/reservation-reminder` — `x-cron-secret` header check
  - `stations/*` public, `slots/qr` giờ đã auth (vừa sửa)
- **IDOR**: `invoice.pay` check `invoice.userId === u.id`; `session.stop` check owner hoặc ADMIN; `notification.read` dùng `updateMany(userId)`; `apikey` ADMIN-only.
- **Race**: `invoice.pay` claim `updateMany(status:"UNPAID")` trong tx; `refund` claim tương tự; voucher re-check limit trong tx.
- **Secrets**: `getSecret()` throw nếu thiếu/`JWT_SECRET` <16 ký tự; `env.ts` validate tất cả biến bắt buộc; log chỉ ghi `userId`/`email` (brute-force lockout) không lộ token/password.

### ⚠️ High (không vỡ 1 instance, vỡ khi scale >1)

| Lỗ hổng | File | Vấn đề | Khi nào fix |
|---|---|---|---|
| In-memory rate limit + lockout | `src/middleware.ts:34`, `src/lib/auth.ts:125` | `rateLimitMap` + `loginAttempts` là `Map` local — 2 instance Node = 2 bảng riêng, kẻ tấn công round-robin vượt limit 2× | Khi deploy >1 replica. Fix: chuyển sang Redis (`INCR` + `EXPIRE`) |
| OCPP in-memory transaction | `src/ocpp/handlers.ts:25-27` | `transactions`/`lastMeterWh` là `Map` local — CSMS restart mất meter cuối, `StopTransaction` fallback về `meterStart` | Khi CSMS chạy nhiều instance hoặc cần survive restart. Fix: persist `lastMeterWh` vào Redis/DB |

### 🟡 Medium (hardening, không gấp)

- `admin/disputes` parse `AuditLog.detail` — dữ liệu là JSON trong cột text, đã bọc try/catch đúng nhưng fragile. Schema hóa `Dispute` riêng khi cần.
- `getDiagnostics` trả `file: diagnostics-${id}-${ts}.log` — chưa check path tồn tại/thực sự upload. Chỉ metadata, OK tạm.
- `loginAttempts` lockout 15p sau 5 lần — brute-force chậm vẫn xuyên qua (5/15p/IP). Đủ cho app nhỏ, thêm CAPTCHA khi có abuse.
- `stations/[id]/reviews`, `tariffs/[id]`, `maintenance/[id]` — IDOR check OK nhưng chưa phân role rõ (ví dụ user sửa tariff). `requireRole` bao phủ, cần audit nội dung từng route khi mở quyền OPERATOR.

### ℹ️ Không áp dụng

- CSRF: cookie `sameSite: lax` + API JSON-only → OK
- CORS: không config = same-origin, đúng cho app nội bộ
- SQLi: Prisma parameterized toàn bộ, không raw string concat

## Đề xuất thứ tự fix

1. **Ngay khi scale >1 replica**: chuyển `rateLimitMap`, `loginAttempts`, OCPP `transactions`/`lastMeterWh` sang Redis (`src/lib/redis.ts` đã có client)
2. **Khi thêm OPERATOR role**: audit lại từng route `[id]` — vài route hiện chỉ check `userId === u.id`, OPERATOR sẽ bị 403 đúng nhưng chưa có quyền hợp lý cho station của mình
3. **Khi dispute scale**: tách `AuditLog` → model `Dispute` riêng (hiện JSON trong text column, đã có guard nhưng không query được)

→ Audit dừng ở đây. Prompt 6 (deadcode) tiếp.
