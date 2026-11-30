# ROADMAP — ưu tiên theo giá trị thực tế

## P0 — Foundation / trust
- [x] Sửa migration performance index sai schema.
- [x] Sửa Prisma 7 seed config.
- [ ] Upgrade dependency bảo mật: Next 16/React 19, zod patch, Prisma stable patch, Sentry patch; xoá duplicate next config nếu cần.
- [ ] Sửa lint pipeline sang ESLint CLI thật, thêm dependency còn thiếu.
- [ ] Sửa middleware/API coverage + Redis rate-limit login/bruteforce.
- [ ] Làm refresh token rotation thật hoặc ghi nhận rõ nếu chưa hoàn tất; logout revoke đúng.
- [ ] Hash API keys thay vì plaintext nếu có migration an toàn.

## P1 — Core user value
- [ ] Public live station discovery an toàn, không auth cho dữ liệu public.
- [ ] Smart Charge Advisor API: `/api/advisor/smart` hoặc tương đương, deterministic scoring + cost/time explanation.
- [ ] Smart Charge Advisor UI trong `/stations`: input vị trí/xe/nhu cầu kWh, hiển thị top recommendation, savings, one-click reserve.
- [ ] Loại bỏ quick-login hardcoded khỏi production/demo công khai; thay bằng demo mode rõ ràng hoặc seeded credentials chỉ trong dev.
- [ ] Landing metrics lấy từ DB/API thật hoặc ghi rõ là demo dataset.

## P2 — Commercial readiness
- [ ] Hoàn thiện agent API: correct price at reservation start time, OpenAPI examples, scope enforcement, hashed keys.
- [ ] Admin/operator reliability: request-id/log correlation, OCPP shutdown registration, restore runbook.
- [ ] Test integration/E2E cho happy paths: login, stations, reservation, checkin/start/stop/pay.
- [ ] Tối ưu bundle `/admin/revenue` và verify performance bằng số liệu.

## P3 — Growth/advanced
- [ ] Fleet smart charging cost optimization report.
- [ ] Load management/demand-response simulation bằng OCPP simulator.
- [ ] Optional natural-language assistant sau khi deterministic advisor đạt chất lượng.
