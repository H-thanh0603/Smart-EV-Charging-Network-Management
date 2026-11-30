# PROGRESS — 2026-11-30

## Hoàn thành
- Cài dependencies sạch bằng `npm ci`.
- Tạo database local `ev_charging`, `ev_charging_test`, shadow DBs trong Postgres hiện có theo `.env` (không in secret).
- Sửa `prisma/migrations/20260827_add_performance_indexes/migration.sql` từ schema legacy sai sang index khớp schema thật.
- Sửa `prisma.config.ts` thêm `migrations.seed = "tsx prisma/seed.ts"`.
- `npx prisma migrate deploy` PASS sau khi resolve migration failed trên DB mới.
- `npx prisma db seed` PASS, tạo dataset demo đầy đủ.
- Production server test trên port 3109: `/api/health` 200, `/api/health/ready` 200.

## Trạng thái: vòng tiền khép kín E2E — 2026-11-30 phase 6c phần chính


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

## Billing loop — khép kín 2026-11-30 (commit mới nhất)
- Wallet hold/preauth: Wallet.heldAmount + WalletHold; hold = 10kWh × rate × multiplier × 1.2 buffer, đặt NGAY trong cùng transaction với session create ở cả 3 đường (checkin, sessions/start, OCPP StartTransaction).
- Auto-capture trong finalize: giải phóng hold + trừ ví số THỰC TẾ, invoice PAID/WALLET_AUTO ngay — E2E kiểm chứng: 500k → 435.880 sau phiên 14kWh/64.120₫.
- Debt enforcement: thiếu tiền → capture phần có, invoice UNPAID = nợ, user bị Blocked ở StartTransaction/402 ở API (đã quan sát thực tế khi chạy simulator).
- Unified pricing: demand/event multiplier snapshot vào session.pricingMultiplier lúc start, finalize nhân ToU subtotal — quote == bill, không tra cứu lại.
- sweepOrphanHolds trong cron dọn hold mồ côi (crash giữa finalize).
- Tradeoff đã chốt: phiên auto-capture không áp voucher/điểm (voucher flow vẫn dùng được cho invoice nợ trả tay). Ghi trong DECISIONS.md.
- Perf honest check: /api/stations/live đÃ có Redis cache 2s sẵn — đo miss ~21ms vs hit ~3.6ms (5.8×), không tối ưu mù thêm. SSE admin cũng hưởng cache chung này.
- Repo hygiene: docs học thuật (4.100+ dòng) archive vào docs/thesis/.

## Security hardening đợt 2 (2026-11-30)
- API key hashing: DB chỉ lưu sha256 + prefix hiển thị evk_xxxxxxxx — leak DB không lộ key dùng được. Migration backfill key cũ bằng pgcrypto nên không key nào bị vô hiệu. checkApiKey tra theo keyHash.
- OCPP TLS thật sự enforce: trước đây tlsOptions() đọc cert rồi BỎ KHÔNG — server luôn plaintext. Giờ có OCPP_TLS_* thì chạy WSS qua https.Server, CA thì mTLS rejectUnauthorized. Verified: ws plaintext bị REJECTED, wss connect OK, plaintext mode không env không regress.
- .env.example đã có sẵn OCPP_TLS_* docs.

## Còn tồn (ghi nhận trung thực)
- Giá áp voucher chỉ dùng được trên đường trả tay — auto-capture bỏ qua voucher (tradeoff có chủ đích, xem DECISIONS).
- OCPP TLS đã enforce khi cấu hình — nhưng production cần cert thật + secret rotation policy (vận hành, không phải code).
- `/admin/revenue-report` UI/API contract mismatch; SLA uptime hardcoded; operator onboarding chưa nối.
- 361 lint warnings legacy (no-explicit-any chủ yếu ở mobile/scripts) — đường siết dần.
- Vitest-only files (api-security/auth/security) loại khỏi default suite vì cần rewrite.
