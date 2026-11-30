# BENCHMARKS — V-GREEN

## Baseline 2026-11-30 trước optimization lớn

### Static verification
- `npx tsc --noEmit`: PASS.
- `npm run build`: PASS.
- `npm run lint`: FAIL interactive (`next lint` wizard).
- `npm audit`: 25 vulnerabilities (2 critical, 14 high, 9 moderate).

### Build output (Next 14 baseline)
- Shared first load JS: 87.8 kB.
- `/`: page 8.02 kB / first load 111 kB.
- `/stations`: page 5.66 kB / first load 117 kB.
- `/admin/revenue`: page 71 kB / first load 182 kB.
- Middleware: 26.4 kB.

### Runtime smoke sau seed
- `/api/health`: 200, memory RSS ~102 MB, heap ~22 MB (đo lúc khởi động).
- `/api/health/ready`: 200, database latency first request ~105 ms.
- Login probe: 6 failed logins → 6×401, không 429 (chứng minh middleware/API rate-limit không áp dụng).

## Sau cải tiến
Chưa đo — sẽ điền bằng số liệu thực sau implementation.

## Verification evidence — 2026-11-30 09:43 (+07:00)

| Check | Kết quả | Bằng chứng |
|---|---|---|
| npm test | **69/69 PASS** | node:test suite, duration ~6.4s |
| npx tsc --noEmit | **PASS** | exit 0 |
| npm run build (Next 16.4.6) | **PASS** | production build exit 0 |
| npm run lint | PASS, 0 errors / 361 warnings legacy | eslint 10 flat config |
| Refresh rotation | first=200, reuse=401, rotated=200, post-logout=401 | curl cookie jar probe |
| Rate limit API | 401×4 → 429×2 sau 4 login sai | probe x-forwarded-for random |
| /api/stations/live anonymous | 200, 16 stations | curl |
| /api/advisor/smart | 200, ranked có score/cost/slot/reasons | curl |
| OCPP Boot→Meter→Stop E2E | Accepted toàn chuỗi, 14.0kWh chốt đúng | ocpp-simulator |
| Telemetry persist | MeterReading row + live cache + invoice 44940đ | psql |
| npm audit | 25 vulns (2 critical) → 13 (0 critical) | npm audit |
