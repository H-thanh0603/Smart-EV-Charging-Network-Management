# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Khách hàng cá nhân (Customer):** Chủ sở hữu xe điện cần tìm trạm sạc gần nhất, xem tình trạng trụ sạc thời gian thực, đặt chỗ trước, check-in quét mã QR tại trụ, theo dõi tiến trình sạc live (kWh, công suất, số tiền) và thanh toán qua ví điện tử tích hợp / đổi voucher điểm thưởng.
- **Tài xế đội xe (Driver / Xanh SM):** Tài xế xe dịch vụ / taxi điện vận hành cường độ cao, cần tìm trạm sạc nhanh, quản lý phương tiện gắn với đội xe doanh nghiệp, hưởng chính sách chiết khấu riêng và theo dõi doanh thu / chi phí sạc.
- **Kỹ thuật viên thực địa (Technician):** Đội ngũ bảo trì tiếp nhận các phiếu sự cố (ticket) của trụ sạc, cập nhật tiến độ sửa chữa, kiểm tra trạng thái phần cứng và đảm bảo tính sẵn sàng của mạng lưới.
- **Quản trị viên (Admin):** Đội ngũ điều phối mạng lưới sạc thông minh: giám sát telemetry trạm sạc thời gian thực (SSE), phân tích doanh thu & biểu đồ tải điện, quản lý người dùng / trụ sạc / giá điện linh hoạt (Time-of-Use), chiến dịch khuyến mãi voucher và tích hợp API / Webhook.

## Product Purpose

V-GREEN là hệ thống vận hành và quản lý mạng lưới trạm sạc xe điện thông minh toàn diện, giúp giải quyết bài toán sạc xe điện tại Việt Nam thông qua kết nối liền mạch giữa phần cứng trạm sạc (chuẩn OCPP 1.6-J), người lái xe điện cá nhân & doanh nghiệp, cùng hệ thống điều hành tập trung.

## Positioning

Hệ thống quản lý sạc thông minh thế hệ mới kết hợp giữa trải nghiệm di động nhanh nhạy (Mobile-first QR check-in, live telemetry SOC% & kWh), chính sách biểu giá điện linh hoạt theo khung giờ (Time-of-Use), quản trị đội xe doanh nghiệp (Fleet management) và giao thức điều khiển trạm sạc công nghiệp OCPP 1.6-J.

## Operating Context

- **Hiện trường sạc:** Người lái xe thao tác nhanh trên thiết bị di động trong điều kiện ngoài trời, trạm sạc công cộng hoặc trung tâm thương mại; cần độ tương phản cao, thao tác quét QR 1 chạm và hiển thị rõ trạng thái trụ (Trống / Đang sạc / Bảo trì).
- **Phòng điều hành & Trạm kỹ thuật:** Màn hình desktop / tablet hiển thị biểu đồ tải điện, bản đồ trực quan mật độ trạm, thông số dòng điện / điện áp realtime và xử lý ticket bảo trì khẩn cấp.

## Capabilities and Constraints

- **Công nghệ cốt lõi:** Next.js 14 App Router, TypeScript, Tailwind CSS, Prisma ORM, Leaflet Maps, Chart.js, Server-Sent Events (SSE) & WebSocket OCPP 1.6-J.
- **Tính năng trọng yếu:** Bản đồ trạm tương tác, đặt lịch giữ chỗ thông minh (tự hủy sau 15p nếu không check-in), phiên sạc trực tiếp với bộ đếm năng lượng & chi phí, ví điện tử VNPay/QR, hệ thống Loyalty 4 bậc (Bronze, Silver, Gold, Platinum), quản lý đội xe, phân quyền 4 vai trò rõ rệt.
- **Ràng buộc UX/UI:** Phải đáp ứng chuẩn Responsive từ màn hình điện thoại (375px) đến màn hình giám sát 4K; hỗ trợ mượt mà cả chế độ Sáng (Light) và Tối (Dark mode); phong cách năng lượng điện hiện đại (Cyber Emerald & Energy Cyan).

## Brand Commitments

- **Tên thương hiệu:** V-GREEN Smart EV Charging Network (EV Charge)
- **Tông giọng:** Chuyên nghiệp, công nghệ cao, tin cậy, tràn đầy năng lượng xanh.
- **Bảng màu nhận diện:** Xanh ngọc lục bảo (Emerald `#10b981`), Xanh năng lượng điện (Energy Cyan `#0891b2` / `#22d3ee`), Nền công nghệ cao (Deep Navy `#0b1220` cho Dark mode, Clean Slate `#f8fafc` cho Light mode).

## Evidence on Hand

- Toàn bộ nghiệp vụ, cơ sở dữ liệu Prisma (`schema.prisma`), bộ icon vector Lucide, bản đồ Leaflet, biểu đồ doanh thu Chart.js, hệ thống API REST & SSE, tài liệu đặc tả đồ án (`GIOI_THIEU_DO_AN.md`, `MO_HINH_HOA_YEU_CAU.md`, `PHAN_TICH_THIET_KE_HE_THONG.md`).

## Product Principles

1. **Energy in Motion (Năng lượng sống động):** Mọi trạng thái hoạt động (sạc, sẵn sàng, bảo trì, dòng tiền) đều được trực quan hóa bằng tín hiệu ánh sáng, telemetry pulse và màu sắc chuẩn xác.
2. **Speed & Clarity First (Nhanh & Rõ ràng):** Thao tác tìm trạm, quét QR check-in và thanh toán phải hoàn thành chỉ trong vài cú chạm, hiển thị thông số kWh và chi phí minh bạch không độ trễ.
3. **Role-Tailored Immersion (Tối ưu theo vai trò):** Khách hàng nhận được trải nghiệm thân thiện, tiện ích; Tài xế có bảng tính chi phí xe tối ưu; Kỹ thuật viên có giao diện phiếu việc tinh gọn; Admin có bảng điều khiển phân tích số liệu mạnh mẽ.
4. **Resilient High-Contrast Craft (Bền bỉ & Tương phản cao):** Thiết kế tỉ mỉ, độ tương phản sắc nét, hoạt động tối ưu dưới ánh nắng chói chang cũng như trong bóng tối ban đêm.
