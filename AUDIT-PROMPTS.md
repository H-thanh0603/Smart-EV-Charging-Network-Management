# Audit tổng hợp + Prompt sửa — V-GREEN

Nguồn: đối chiếu SECURITY-AUDIT.md, PERF-AUDIT.md, PROD-READINESS.md, DEADCODE-REPORT.md + kiểm tra trực tiếp code (`src/middleware.ts`, `src/lib/auth.ts`, `src/ocpp/handlers.ts`, schema 26 models, 70 route files).

## A. Bảng vấn đề xếp theo mức độ

### 🔴 High — vỡ khi deploy thật

| # | Vấn đề | File | Hậu quả |
|---|---|---|---|
| 1 | Rate limit + lockout in-memory | `src/middleware.ts:34`, `src/lib/auth.ts:125` | 2 replica = bypass 2×; memory leak (Map không expire entry) |
| 2 | OCPP `transactions`/`lastMeterWh` Map local | `src/ocpp/handlers.ts:25-27` | Restart CSMS = mất meter cuối, StopTransaction chốt sai kWh → mất tiền |
| 3 | OCPP không register shutdown | `src/ocpp/server.ts` | SIGTERM kill thô — session ACTIVE không finalize, hoá đơn sai |
| 4 | Backup chưa có restore/test | `scripts/backup.sh` | Backup chưa verify = không có backup |

### 🟡 Medium — kiến trúc/data

| # | Vấn đề | File | Hậu quả |
|---|---|---|---|
| 5 | Dispute nhét JSON trong `AuditLog.detail` | `src/app/api/admin/disputes` | Không query/join được, fragile khi scale dispute |
| 6 | SSE admin live poll 4 query × 5s × admin | `src/app/api/admin/live/stream/route.ts` | ~10 admin = ~4800 query/phút vô ích |
| 7 | `webhooks`, `apikeys`, `stations/[id]/slots` findMany không `take` | route.ts tương ứng | Response phình khi data lớn |
| 8 | Route `[id]` chỉ check `userId === u.id` | reviews/tariffs/maintenance | Khi mở role OPERATOR sẽ bị 403 sai + không có quyền hợp lý |
| 9 | OCPP mTLS chưa enforce | `src/ocpp/server.ts` | Shared secret duy nhất — lộ secret = giả mạo charge point |
| 10 | Brute-force chậm xuyên lockout (5/15p/IP) | `src/lib/auth.ts` | Attack phân tán IP vẫn thử được; không CAPTCHA |
| 11 | `getDiagnostics` trả tên file không verify tồn tại | `src/ocpp/handlers.ts` | Metadata giả — admin tưởng có log, thực không |
| 12 | Test coverage mỏng: 1425 dòng test / 70 route | `tests/` | Flow tiền (pay/refund/session finalize) không đủ bảo hiểm regression |
| 13 | Không `/metrics` Prometheus | — | Chỉ Sentry + SLA tự chế, thiếu observability chuẩn |
| 14 | `rateLimitMap` key dựa `x-forwarded-for` | `src/middleware.ts:38` | Attacker spoof header → đổi IP mỗi request, vô hiệu hoá limit |

### ℹ️ Low / chấp nhận tạm
- `.env` chưa commit (đúng, `git check-ignore` pass) — nhưng `.env.example` dùng password `vgreen_secret_2024` dạng predictable.
- CSRF/CORS/SQLi: đã OK (cookie lax, same-origin, Prisma parameterized).
- `txCounter = Date.now()/1000` trong OCPP — va transactionId nếu restart trong <1s còn socket cũ sống (edge, hiếm).

---

## B. Prompt nhờ AI sửa (copy-paste từng cụm)

### P1 — Rate limit + lockout lên Redis (High, fix cả #1 + #14)

```text
Repo: Next.js 14 app router + Prisma + ioredis (client sẵn ở src/lib/redis.ts).
Vấn đề:
1. src/middleware.ts dùng `rateLimitMap` Map local → multi-instance bypass.
2. src/lib/auth.ts `loginAttempts` Map local → cùng vấn đề.
3. Rate-limit key tin `x-forwarded-for` → spoof được.
Yêu cầu:
- Viết src/lib/rate-limit.ts: `checkRateLimit(key, limit, windowMs)` dùng Redis INCR + PEXPIRE, atomic bằng Lua hoặc MULTI; fail-open khi Redis down (giữ Map local làm fallback).
- middleware.ts gọi hàm mới; key = ip từ x-forwarded-for CHỈ khi trust proxy (check env TRUST_PROXY), fallback x-real-ip/socket.
- src/lib/auth.ts chuyển checkBruteForce/recordFailedLogin sang cùng helper, key `bf:<email>`.
- Giữ nguyên API/return shape để route hiện tại không đổi.
- Thêm 1 test file assert-based kiểm tra: vượt limit → 429, reset sau window, fail-open khi Redis lỗi.
Ràng buộc: không thêm dependency mới; ioredis đã có.
```text

### P2 — OCPP persist transaction state + graceful shutdown (High, #2 + #3 + #11)

```text
Repo: OCPP 1.6J server trong src/ocpp/ (ws), ChargingSession model có transactionId + meterStart.
Vấn đề:
1. handlers.ts giữ `transactions` + `lastMeterWh` trong Map → restart mất meter cuối, StopTransaction fallback meterStart → hoá đơn 0 kWh.
2. server.ts không register vào src/lib/shutdown.ts → SIGTERM kill session ACTIVE.
3. handleGetDiagnostics trả tên file không verify tồn tại.
Yêu cầu:
- `lastMeterWh`: ghi vào Redis key `ocpp:meter:<txnId>` mỗi MeterValues (TTL 24h); StopTransaction đọc Redis → fallback DB session.meterStart.
- `transactions` map: StartTransaction đã persist ChargingSession — rebuild map từ DB lúc boot (query status=ACTIVE) thay vì tin memory.
- Thêm `shutdownManager.register("ocpp", async () => { broadcast RemoteStopTransaction hoặc finalize sessions ACTIVE, wss.close() })`.
- getDiagnostics: check file tồn tại (fs.access) trước khi trả, không có → status Unknown.
- Giữ tương thích OCPP 1.6J message format.
```text

### P3 — Backup restore + runbook (High, #4)

```text
Repo có scripts/backup.sh (pg_dump → gzip → S3 + Redis BGSAVE, retention 30d) nhưng không có restore.
Viết scripts/restore.sh:
- Arg: file backup (local path hoặc s3:// key).
- Verify checksum/trước khi restore, pg_restore vào DB tạm → chạy `SELECT count(*)` sanity check các bảng chính → mới swap vào DATABASE_URL.
- Restore Redis dump nếu có.
- --dry-run mode.
Cập nhật README.md/SETUP.md mục runbook restore step-by-step.
Ràng buộc: chỉ dùng bash + pg tools + aws cli sẵn có; fail nhanh, không xoá DB cũ trước khi restore test thành công.
```text

### P4 — Dispute thành model riêng (Medium, #5)

```text
Hiện dispute lưu JSON trong AuditLog.detail (cột text), admin/disputes parse JSON fragile, không query được.
Yêu cầu:
- Thêm model `Dispute` trong prisma/schema.prisma: id, sessionId?, invoiceId?, userId, status (OPEN/RESOLVED/REJECTED), reason, resolution?, createdAt, resolvedAt, resolverId.
- Migration + backfill: script đọc AuditLog có action liên quan dispute → insert Dispute rows (best-effort, log skip).
- Đổi src/lib/dispute.ts + api/admin/disputes routes sang model mới; giữ AuditLog chỉ làm audit trail.
- Index (userId, status), (status, createdAt).
```text

### P5 — Admin live SSE: poll → push / giảm tải (Medium, #6 + #7)

```text
Vấn đề: src/app/api/admin/live/stream/route.ts chạy 4 query mỗi 5s mỗi admin kết nối.
Yêu cầu (chọn phương án đơn giản nhất đủ dùng):
- Ưu tiên: tăng interval 15s + chỉ query khi có thay đổi (so sánh max(updatedAt) hoặc version counter trong Redis INCR khi session start/stop — src/lib/session.ts finalize điểm để INCR `live:version`).
- SSE chỉ push khi version đổi → idle admin tốn 1 GET Redis/15s thay vì 4 query/5s.
Đồng thời:
- Thêm `take: 100` + `?page` cho route webhooks, apikeys, stations/[id]/slots theo pattern phân trang sẵn có trong repo.
```text

### P6 — RBAC OPERATOR audit (Medium, #8)

```text
Repo có role USER/ADMIN + cột operatorId trên Station (migration 20260827_add_operator_id).
Kế hoạch thêm role OPERATOR chỉ quản lý station thuộc mình.
Yêu cầu:
- Rà 70 route files trong src/app/api: liệt kê route nào đang check `userId === u.id` mà OPERATOR cần quyền (slots của station mình, sessions, maintenance, revenue).
- Thêm helper `requireOperatorStation(stationId)` trong src/lib/auth.ts check `station.operatorId === user.id`.
- Viết trước bảng quyền (route × USER/OPERATOR/ADMIN) vào docs/ để review trước khi sửa code.
- KHÔNG đổi behaviour USER/ADMIN hiện tại.
```text

### P7 — OCPP hardening: mTLS + idTag + txCounter (Medium, #9 + edge txCounter)

```text
src/ocpp/server.ts đã có chỗ env OCPP_TLS_* nhưng chưa enforce.
Yêu cầu:
- Khi OCPP_TLS_SERVER_CERT/KEY/CLIENT_CA có đủ → chuyển wss sang https.Server với requestCert, rejectUnauthorized; thiếu env → log WARN "running plaintext, dev only" và refuse start khi NODE_ENV=production.
- txCounter hiện Date.now()/1000 — restart nhanh có thể trùng transactionId cũ → đổi sang persist counter (DB sequence hoặc Redis INCR `ocpp:txseq`).
- Authorize: hiện findUserByIdTag match id OR email — thêm rate limit per-cpId cho Authorize (chống enum idTag), log attempt vào AuditLog.
```text

### P8 — Auth hardening chống brute-force phân tán (Medium, #10)

```text
Sau khi P1 xong (Redis lockout):
- Lockout theo email (đã có) + thêm progressive delay: mỗi fail lần n → delay trả lời min(2^n * 200ms, 5s).
- Thêm key `bf:ip:<ip>` cấp độ IP: >20 fail/15p → block IP 1h.
- AuditLog ghi LOGIN_FAILED với ip + userAgent (đã có logger, chỉ cần thêm fields).
- Optional CAPTCHA: chỉ stub env RECAPTCHA_* + comment TODO, không implement.
```text

### P9 — Test coverage cho money path (Medium, #12)

```text
Repo: node:test + tsx, tests/*.test.ts, DATABASE_URL test postgres.
Viết tests cho flow tiền chưa có:
- invoice.pay: đủ ví → PAID + WalletTransaction âm; voucher đúng limit; double-pay → ALREADY_PAID (race: 2 request song song chỉ 1 thắng).
- session finalize: meterStop < meterStart → reject/clamp; tariff đổi giữa session → giá chốt theo tariff lúc start.
- refund flow: claim updateMany đúng status, không refund 2 lần.
Pattern theo tests/voucher.test.ts + helpers.ts sẵn có. Không cần framework mới.
```text

### P10 — Observability nhẹ (Low, #13)

```text
Không cần prom-client ngay. Làm:
- /api/health/ready thêm field: uptime, redis.ping ok, số session ACTIVE.
- Log structured thêm `reqId` (crypto.randomUUID per request trong middleware, đính vào logger child).
- Bỏ qua Prometheus — thêm khi có dashboard thật.
```text

---

## C. Thứ tự đề xuất chạy

1. **P3** restore script (rẻ, verify backup hiện có).
2. **P1 + P2** trước khi scale >1 replica / deploy prod thật.
3. **P9** test money path trước khi refactor bất kỳ cái nào ở trên — net an toàn.
4. **P4–P8** theo roadmap tính năng (OPERATOR role, dispute scale, OCPP TLS khi ra mạng ngoài).
5. **P5, P10** khi có nhiều admin / cần trace.
