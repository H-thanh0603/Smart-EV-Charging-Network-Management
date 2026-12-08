# PROJECT AUDIT — V-GREEN Smart EV Charging Network

Ngày audit: 2026-11-30. Phương pháp: đọc kiến trúc/thực thi code, cài dependencies sạch, migrate/seed database thật, chạy production build, probe API bằng curl. Không tin các tuyên bố trong README/audit cũ nếu chưa kiểm chứng.

## Baseline đã kiểm chứng

| Hạng mục | Kết quả trước khi sửa | Bằng chứng |
|---|---|---|
| TypeScript | PASS | `npx tsc --noEmit` exit 0 |
| Production build | PASS | `npm run build` exit 0, 93 static pages + 89 API routes |
| Database fresh setup | FAIL → FIXED | migration `20260827_add_performance_indexes` dùng schema legacy `users/password_hash/chargers/location`, lỗi `42P01 relation "users" does not exist` |
| Seed | FAIL → FIXED | Prisma 7 không đọc `package.json prisma.seed`; cần `migrations.seed` trong `prisma.config.ts` |
| Lint | FAIL | `npm run lint` mở interactive wizard vì dùng `next lint` trong khi repo đã có flat ESLint config nhưng thiếu dependency ESLint trực tiếp |
| Runtime health | PASS sau khi migrate/seed | `/api/health` 200; `/api/health/ready` 200, DB latency lần đo đầu ~105ms |
| API rate limit/security headers | FAIL | middleware matcher loại trừ `/api`; probe login 6 lần sai vẫn `401` cả 6, không `429`; response API không có security headers middleware |
| Public station discovery | FAIL UX | `/stations` public nhưng `/api/stations/live` yêu cầu auth → người chưa login thấy trạm rỗng/lỗi |
| Dependencies | FAIL | `npm audit`: 25 vulnerabilities = 2 critical, 14 high, 9 moderate. Critical trong `next` và `@sentry/nextjs`; high trong `zod`, `prisma`, `postcss` chain |
| Demo truthfulness | FAIL | landing page hard-code quick login password `123456`, metrics `50+`, `300+`, `99.8%`, `100K+` không lấy từ dữ liệu thật |

## Baseline bundle quan trọng

- Shared first load JS: 87.8 kB.
- `/`: 8.02 kB page, 111 kB first load.
- `/stations`: 5.66 kB page, 117 kB first load.
- `/admin/revenue`: 71 kB page, 182 kB first load (ứng viên tối ưu bundle/chart lazy-load).

## Kiến trúc hiện có

- Next.js 14.2.35 App Router + React 18.3.1, TypeScript strict.
- Prisma 7.9 + PostgreSQL thông qua `@prisma/adapter-pg`.
- Redis/ioredis đã có helper rate-limit/cache nhưng chưa được dùng đủ.
- OCPP 1.6J WebSocket server, state machine, offline buffer, simulator.
- 89 API routes: auth, station/slot, reservation, session, invoice/wallet/VNPay, loyalty/voucher, fleet, maintenance, operator/admin, webhook/API key/agent intent.
- Domain model khá đầy đủ nhưng nhiều trạng thái là string thay vì enum/typed constants.
- Đã có differentiator tiềm năng: partner/agent API 2-phase `propose → confirm` với idempotency key (`AgentIntent`), nhưng chưa hoàn thiện bảo mật/pricing theo thời điểm đặt.

## Rủi ro/cơ hội ưu tiên

### Critical/High cần xử lý ngay
1. Upgrade Next.js/React và các dependency có bản vá bảo mật; đồng thời sửa lint pipeline.
2. API middleware matcher phải bao phủ API hoặc chuyển enforcement xuống route layer; login brute-force/rate-limit phải dùng Redis thật.
3. Refresh token hiện tuyên bố rotation nhưng không single-use; logout cũng không xoá refresh cookie đúng path.
4. API keys lưu plaintext trong DB — cần hash + hiển thị key một lần.
5. `AgentIntent` pricing dùng tariff tại thời điểm hiện tại thay vì `startTime` đặt trước → sai giá future reservation.

### Product gap lớn nhất
- Chưa có một “reason to choose” đủ mạnh. Nên tập trung vào **Smart Charge Advisor**: gợi ý trạm/trụ/khung giờ tối ưu theo connector, khoảng cách, availability realtime, công suất, giá ToU/demand và cost savings — explainable, một chạm đặt chỗ. Đây là giá trị thật, không cần AI buzzword.
- Partner/AI-agent ready API (`propose/confirm`) có thể trở thành differentiator B2B nếu hoàn thiện bảo mật, pricing và tài liệu OpenAPI.

## Các file trạng thái làm việc

- `DECISIONS.md` — quyết định kiến trúc/sản phẩm và lý do.
- `ROADMAP.md` — ưu tiên triển khai theo giá trị.
- `PROGRESS.md` — trạng thái đã làm/chưa làm, lệnh kiểm chứng.
- `BENCHMARKS.md` — số liệu trước/sau.
