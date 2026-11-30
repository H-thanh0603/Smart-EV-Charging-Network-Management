# PROGRESS — 2026-11-30

## Hoàn thành
- Cài dependencies sạch bằng `npm ci`.
- Tạo database local `ev_charging`, `ev_charging_test`, shadow DBs trong Postgres hiện có theo `.env` (không in secret).
- Sửa `prisma/migrations/20260827_add_performance_indexes/migration.sql` từ schema legacy sai sang index khớp schema thật.
- Sửa `prisma.config.ts` thêm `migrations.seed = "tsx prisma/seed.ts"`.
- `npx prisma migrate deploy` PASS sau khi resolve migration failed trên DB mới.
- `npx prisma db seed` PASS, tạo dataset demo đầy đủ.
- Production server test trên port 3109: `/api/health` 200, `/api/health/ready` 200.

## Trạng thái: hoàn tất phase 6a+6b lõi, bàn giao có kiểm chứng


## Lệnh kiểm chứng hiện tại
```bash
npx tsc --noEmit
npm run build
npx prisma migrate deploy
npx prisma db seed
npx next start -p 3109
curl http://localhost:3109/api/health
curl http://localhost:3109/api/health/ready
```

## Đã xử lý (2026-11-30, có bằng chứng)
- Next 16.4.6 + React 19.3.1 + eslint 10 flat config: build PASS, lint PASS (0 errors, 361 warnings legacy), 69/69 node-tests PASS.
- Critical npm audit: 25 vulns (2 critical) → 13 (0 critical) sau upgrade; còn lại là chain dev/transitive.
- Middleware matcher đã bao phủ `/api` — probe thật: 6 login sai liên tiếp → `401 401 401 401 429 429`, security headers + X-RateLimit-* xuất hiện trên API.
- `/api/stations/live` anonymous 200, trả 16 trạm (public discovery fixed).
- Smart Charge Advisor: `/api/advisor/smart` 200, trả recommendations có score/cost/reasons; UI card trên /stations.
- Refresh token rotation single-use (Redis SET NX) + jti unique; logout revoke + xoá đúng path cookie.
- Agent confirm tạo reservation PENDING (không còn khóa slot vĩnh viễn).
- OCPP meter xử lý Wh/kWh đúng spec, bỏ đoán đơn vị theo độ lớn (rủi ro overbill 1000×).
- VNPay return URL → `/api/payments/vnpay/return` (wallet-aware).
- Refund invoice chỉ còn ADMIN.
- `/api/slots` GET yêu cầu ADMIN/TECHNICIAN; public slot payloads không còn qrCode/lastError/heartbeat.
- Telemetry: MeterReading table + live cache columns trên ChargingSession; handler persist power/SoC/energy (throttle 20s); session UI dùng số đo thật, gắn nhãn ước tính.
- Docker: OCPP_PORT đúng tên env, xoá mount init.sql không tồn tại, passwords không còn default yếu (compose hard-fail khi thiếu).

## Đã verify E2E trên production build (2026-11-30)
- Refresh rotation: first=200, reuse-old=401, rotated=200, jti unique, logout → refresh sau logout = 401.
- Logout revoke thật — fix được bug thiết kế: refresh cookie path /api/auth/refresh khiến logout không đọc được cookie để revoke; đổi path /api/auth.
- OCPP E2E: tìm và sửa race condition CRITICAL trong server — listener "message" đăng ký sau 2 await DB nên frame BootNotification đầu tiên bị drop, trụ sạc thật không bao giờ boot được. Sau fix: Boot=Accepted, StartTransaction=Accepted, 4× MeterValues, StopTransaction=Accepted.
- Telemetry pipeline E2E: MeterReading persist powerKw=52.4/socPercent=30, session live cache cập nhật, chốt phiên 14.0kWh đúng công tơ, invoice 44940đ.

## Còn tồn (ghi nhận trung thực)
- API key vẫn plaintext trong DB (chưa hash).
- Giá hiển thị (dynamic pricing) ≠ giá chốt hoá đơn (chỉ ToU) — chưa unify pricing engine.
- Không có payment hold/preauth trước khi sạc — rủi ro business lớn nhất còn lại.
- OCPP TLS/mTLS chưa bật (server vẫn ws plaintext nội bộ).
- `/admin/revenue-report` UI/API contract mismatch; SLA uptime hardcoded; operator onboarding chưa nối.
- 361 lint warnings legacy (no-explicit-any chủ yếu ở mobile/scripts) — đường siết dần.
- Vitest-only files (api-security/auth/security) loại khỏi default suite vì cần rewrite.
