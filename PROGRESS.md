# PROGRESS — 2026-11-30

## Hoàn thành
- Cài dependencies sạch bằng `npm ci`.
- Tạo database local `ev_charging`, `ev_charging_test`, shadow DBs trong Postgres hiện có theo `.env` (không in secret).
- Sửa `prisma/migrations/20260827_add_performance_indexes/migration.sql` từ schema legacy sai sang index khớp schema thật.
- Sửa `prisma.config.ts` thêm `migrations.seed = "tsx prisma/seed.ts"`.
- `npx prisma migrate deploy` PASS sau khi resolve migration failed trên DB mới.
- `npx prisma db seed` PASS, tạo dataset demo đầy đủ.
- Production server test trên port 3109: `/api/health` 200, `/api/health/ready` 200.

## Đang làm
- Nghiên cứu/upgrade Next.js 16 + React 19 và vá dependencies bảo mật.
- Audit sâu bởi background agents (technical/market/technology) đang chạy.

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

## Biết trước nhưng chưa xử lý
- `npm run lint` interactive/fail.
- Middleware matcher hiện loại trừ `/api`, nên rate limit/API security headers không áp dụng.
- `/api/stations/live` yêu cầu auth, làm public stations page rỗng cho anonymous user.
- Refresh token không thật sự single-use; logout không xoá refresh cookie đúng path.
- API key plaintext; agent intent future pricing sai.
- Dependency audit có critical/high vulnerabilities.
