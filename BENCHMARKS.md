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
