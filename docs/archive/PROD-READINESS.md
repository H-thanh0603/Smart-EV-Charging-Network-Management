# Production Readiness — V-GREEN (Oct 2026)

Checklist từng hạng mục. Tổng quan: **sẵn sàng chạy 1 instance**, cần fix 2 điểm khi scale.

## PASS ✅

| Hạng mục | Chi tiết |
|---|---|
| Env | `.env.example` đủ biến bắt buộc; `src/lib/env.ts` validate fail-fast (`JWT_SECRET` <16 → crash); Sentry optional (không DSN → no-op) |
| Logging | `src/lib/logger.ts` structured JSON (prod) + pretty (dev), Pino-style `info(obj, msg)`; không `console.log` sót trong route/lib chính (chỉ `server.ts` boot + `shutdown.ts` signal) |
| Error | `safeRoute` + `ApiError` ở route nhạy cảm; catch trả `{error}` không lộ stack; `invoice.pay` map lỗi business (`ALREADY_PAID`, `VOUCHER_LIMIT`) |
| Graceful shutdown | `src/lib/shutdown.ts` register handler + SIGTERM/SIGINT; `src/ocpp/server.ts` cần `register("ocpp", () => wss.close())` (TODO khi cần) |
| Health check | `/api/health` liveness; `/api/health/ready` check DB `SELECT 1` + memory + event loop lag — trả 503 khi DB chết |
| Docker | Multi-stage `Dockerfile`: deps → builder → runner `USER nextjs`, `HEALTHCHECK` `/api/health`, `EXPOSE 3000` |
| CI/CD | `.github/workflows/ci.yml`: lint → tsc → test (Postgres service) → docker build → SSH deploy + `prisma migrate deploy` |
| Backup | `scripts/backup.sh` pg_dump → gzip → S3 + Redis BGSAVE + retention 30d (vừa fix `stat -f%z` → `-c%s` cho Linux) |
| Monitoring | Sentry optional qua `src/instrumentation.ts`; `sla.ts` metric uptime/MTBF/MTTR; OCPP `getBufferStats` |

## GAP cần fix 🟡

| Hạng mục | Vấn đề | Fix |
|---|---|---|
| Scale >1 instance | `loginAttempts`, `rateLimitMap`, OCPP `transactions`/`lastMeterWh` là `Map` local — nhiều replica = rate limit vỡ, txn mất | Chuyển sang Redis khi deploy >1 (`src/lib/redis.ts` có client) |
| Backup restore | Chỉ có `backup.sh`, không có `restore.sh` — chưa test restore được | Thêm `restore.sh` hoặc ghi runbook restore vào README |
| OCPP shutdown | `server.ts` chưa `register` vào `shutdown.ts` — SIGTERM đóng process thô, không finalize session ACTIVE đang chạy | Thêm `shutdownManager.register("ocpp", ...)` trong `server.ts` khi cần |
| `.env.example` thiếu | `OCPP_SECRET`, `JWT_REFRESH_SECRET`, `CRON_SECRET`, `OCPP_TLS_*` không có trong example | Bổ sung vào `.env.example` (không bắt buộc cho dev nhưng cần khi deploy) |
| Request ID | `request-id.ts` đã xoá (deadcode) — nếu cần tracing sau này, thêm middleware request-id vào `middleware.ts` | Khi cần trace multi-service |

## Không áp dụng

- Metrics Prometheus: không có `/metrics` endpoint — Sentry + SLA metric đủ cho quy mô hiện tại. Thêm `prom-client` khi cần dashboard.
- mTLS OCPP: `OCPP_TLS_*` env đã có chỗ trong `server.ts` nhưng chưa enforce — chấp nhận shared secret ở mạng nội bộ.

## Đã sửa đợt này

- `scripts/backup.sh`: `stat -f%z` (macOS) → `stat -c%s` với fallback (Linux) — restore verify chạy đúng trên server Linux.
- `src/app/api/health/ready/route.ts`: thêm comment `ponytail:` cho cành `allHealthy` bị bỏ sót (không đổi hành vi, đánh dấu chỗ mở rộng).

## Đề xuất chạy production

```bash
# Env tối thiểu prod
DATABASE_URL=postgresql://...
REDIS_URL=redis://...
JWT_SECRET=<32+ ký tự>
JWT_REFRESH_SECRET=<32+ ký tự>
OCPP_SECRET=<bí mật cho charge point>
CRON_SECRET=<bí mật cho cron call>
VNPAY_TMN_CODE + VNPAY_HASH_SECRET (nếu dùng VNPay)
SENTRY_DSN (nếu muốn error tracking)
```

```bash
# Deploy
docker compose up -d db redis
docker compose exec app npx prisma migrate deploy  # apply 2 migration mới
docker compose up -d app
# Cron reservation (mỗi phút)
curl -H "x-cron-secret: $CRON_SECRET" http://localhost:3000/api/cron/reservation-reminder
```

→ Checklist xong. App chạy được production 1 instance ngay; fix 2 điểm Redis khi scale.
