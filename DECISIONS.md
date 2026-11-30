# DECISIONS — V-GREEN Product/Engineering

## D1. Chiến lược sản phẩm
Không biến dự án thành “feature soup”. Mục tiêu là một EV charging operating system nhỏ nhưng đáng tin cậy, với 2 điểm khác biệt có thể chứng minh:
1. **Smart Charge Advisor** cho driver/customer/fleet: chọn nơi + thời điểm sạc tối ưu bằng thuật toán explainable.
2. **Agent-ready reservation API** cho partner/AI agents: propose → confirm, idempotent, giá minh bạch, scopes rõ ràng.

## D2. Ưu tiên nền bảo mật/vận hành trước tính năng mới
Lý do: sản phẩm thương mại không thể đứng trên migration hỏng, dependency critical, auth rotation sai và rate-limit không hoạt động. UI đẹp nhưng core flow public bị lỗi sẽ không đạt nghiệm thu.

## D3. Upgrade Next.js 16 có kiểm soát
Quyết định: nâng Next 14.2.35 → Next 16.4.6 và React 19.x, vì:
- npm audit xác nhận Next hiện tại nằm trong nhiều dải CVE/DoS/SSRF/cache poisoning; fix available yêu cầu major upgrade.
- Next 16.4.6 phát hành 2026-11-09, đã qua >7 ngày tại ngày làm việc 2026-11-30.
- Repo đã có flat ESLint config phù hợp hướng mới; `next lint` hiện broken.
Ràng buộc: phải đọc migration guide Next 15 + 16, chạy codemod/kiểm tra async request APIs, build/test sau upgrade. Không nâng Prisma lên 8 RC vì chưa stable; chỉ vá trong nhánh stable phù hợp nếu có.

## D4. Không dùng AI nếu thuật toán truyền thống tốt hơn
Smart Charge Advisor dùng scoring/constraint optimization deterministic: connector compatibility, haversine distance, availability, power, tariff theo giờ VN, demand occupancy, rating/premium, estimated wait/cost. Mọi recommendation phải có `reasons[]` và cost breakdown. Chỉ xem xét LLM cho natural-language layer sau khi core đúng.

## D5. Migration `20260827_add_performance_indexes` được viết lại
Migration cũ tham chiếu schema legacy không tồn tại và không thể đã được apply thành công ở đâu. Vì fresh setup hoàn toàn hỏng, viết lại migration này là cách nhỏ nhất khôi phục tính đúng đắn; ghi nhận rõ trong migration comment.

## D6. Public station discovery là core flow
Trạm/availability cơ bản là dữ liệu public trong sản phẩm charging network thật (tương tự PlugShare/ChargePoint). Cho phép xem công khai, nhưng không lộ user/session identifiers hay thông tin nhạy cảm. Đặt chỗ/sạc/thanh toán vẫn bắt buộc auth.

## 2026-11-30 — Billing: hold/preauth + auto-capture + pricing snapshot

**Quyết định:** mô hình preauth giống CPMS thương mại. Hold ước tính (10kWh × rate × multiplier × 1.2)
đặt trong cùng transaction với session create; finalize capture số thực tế nguyên tử;
thiếu tiền → nợ + chặn phiên mới. Multiplier demand/event snapshot lúc start (quote == bill).

**Tradeoff có chủ đích:** phiên auto-capture bỏ qua voucher/điểm đổi — vì voucher là lựa chọn
của user lúc trả tay, không thể biết trước khi capture tự động. Voucher vẫn áp dụng được
cho invoice nợ (UNPAID) trả tay qua /api/invoices/[id]/pay. Nếu muốn voucher trên auto-capture,
cần "voucher mặc định" per-user — backlog.

**Vì sao không cho ví âm:** âm ví làm phức tạp kế toán và báo cáo; chặn ở hold đơn giản hơn
và đúng thực tế CPMS (VinFast/V-GREEN đều yêu cầu số dư trước).
