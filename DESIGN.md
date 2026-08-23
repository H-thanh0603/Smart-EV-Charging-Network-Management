# Hệ Thống Thiết Kế Giao Diện — EV Charge VN (Cyber-Energy Design System)

Tài liệu quy chuẩn thiết kế giao diện cao cấp (Design Tokens, Typography, Layout, HUD Components & Micro-interactions) cho nền tảng quản lý mạng lưới sạc xe điện thông minh **EV Charge VN & V-GREEN Ecosystem**.

---

## 1. Triết lý Thiết kế (Design Philosophy)

* **Phong cách cốt lõi**: *Premium Clean Tech & Cyber-Energy*.
* **Cảm xúc người dùng**: Hiện đại, tin cậy, chính xác cao (precision telemetry), tràn đầy năng lượng xanh nhưng thanh lịch và dễ đọc trong mọi điều kiện ánh sáng.
* **Tối ưu trải nghiệm**: Tối giản thao tác (1-tap check-in, 1-click test roles, visual progress gauges, live telemetry ticker).

---

## 2. Bảng Màu Thương Hiệu (Color Tokens)

| Token | Hex / CSS Variable | Mục đích sử dụng |
| :--- | :--- | :--- |
| **Emerald (Chính)** | `#10b981` / `var(--accent)` | Năng lượng sạc pin, trạng thái hoạt động, nút CTA chính, huy hiệu thành công |
| **Emerald Dark** | `#059669` / `var(--accent-hover)` | Trạng thái Hover của nút bấm và tương tác người dùng |
| **Energy Cyan** | `#0891b2` / `#06b6d4` | Luồng dữ liệu Realtime SSE, telemetry công suất kW, đồ thị sản lượng |
| **Safety Amber** | `#d97706` / `#f59e0b` | Tạm tính chi phí, giờ cao điểm ToU, trạng thái chờ thanh toán, điều phối kỹ thuật |
| **Alert Rose** | `#e11d48` / `#f43f5e` | Cảnh báo sự cố Critical, dừng khẩn cấp phiên sạc, trụ ngắt kết nối |
| **Deep Space Navy** | `#070d18` / `#0f172a` | Nền Dark mode chuẩn tương phản cao (≥ 4.5:1), HUD cockpit |
| **Clean Slate** | `#f8fafc` / `#ffffff` | Nền Light mode dịu mắt, thẻ nổi glassmorphism |

---

## 3. Typography & Đồ Họa

* **Display Headings**: Font `Space Grotesk`, `font-black` / `font-extrabold`, `letter-spacing: -0.02em` tạo cảm giác hiện đại và công nghệ.
* **Body & Labels**: Font `Space Grotesk` / `Inter`, `font-medium`, `line-height: 1.5`, tương phản rõ ràng.
* **Telemetry & Numeric Values**: Font `ui-monospace, monospace`, `font-variant-numeric: tabular-nums` cho công suất kW, điện năng kWh, giá cước VND và đồng hồ đếm ngược để chống nhảy giật layout.

---

## 4. Thành Phần Giao Diện Đặc Trưng (Components & HUD)

1. **Volt-Line Rails (`.volt-line`)**:
   Dải ánh sáng năng lượng tinh tế phía trên các thẻ card chính, tạo điểm nhấn cyber-energy sang trọng.
2. **Telemetry Cockpit (`/sessions/[id]`)**:
   Màn hình theo dõi dòng điện trực tiếp với thanh đo SOC pin có hiệu ứng xung nhịp năng lượng (`.pulse-glow`), đồng hồ đo công suất tức thời và đồng bộ chu kỳ 4 giây.
3. **Thẻ Ví Điện Tử Holographic (`/wallet`)**:
   Mô phỏng thẻ thanh toán thông minh V-GREEN với hiệu ứng tán xạ ánh sáng, chip mã số thẻ, và bảng nạp tiền VNPay Sandbox tức thì.
4. **Bản Đồ Trạm Tương Tác (`/stations`, `StationMap.tsx`)**:
   Leaflet custom EV Pins phân màu theo trạng thái (Xanh lá: Còn trụ sạc; Vàng: Đông xe; Đỏ: Hết chỗ; Xám: Bảo trì), popup hiển thị công suất cao nhất và số lượng cổng sạc khả dụng.
5. **Realtime SSE Monitor (`/admin/live`)**:
   Bảng điều phối trung tâm với ticker nhịp tim stream, tình trạng từng cổng sạc vật lý (CCS2, Type 2, CHAdeMO, GB/T) và ước tính thời gian hoàn thành cho từng xe đang sạc.

---

## 5. Phân Hệ Trải Nghiệm 4 Vai Trò (Multi-Role UX)

| Vai trò | Phân hệ Shell | Điểm nhấn giao diện |
| :--- | :--- | :--- |
| **Khách hàng cá nhân** | `CustomerShell` | Header thông minh có chip số dư ví, chuông thông báo, quét QR nhanh và thanh điều hướng nổi di động (Floating Nav) |
| **Tài xế Xanh SM** | `DriverShell` | Nhận diện đội xe Fleet Xanh SM, mã giảm giá 15%, gợi ý trạm sạc DC nhanh gần nhất và quản lý danh mục xe VinFast (VF 3 -> VF 9) |
| **Kỹ thuật viên** | `TechnicianShell` | Bảng điều phối hiện trường với ticker cảnh báo sự cố Critical, danh sách công việc ưu tiên và trạng thái sửa chữa theo trạm |
| **Quản trị viên HQ** | `AdminShell` | Deep Space Command Console với sidebar phân nhóm chức năng, ticker thống kê live toàn quốc và hệ thống quản lý ToU, Webhook, Bảo trì |

---

## 6. Tiêu Chuẩn Kiểm Thử & Tương Thích

* **Next.js 14 App Router**: Biên dịch thành công 100% với Static Page Optimization và Dynamic API streams (`export const dynamic = "force-dynamic"`).
* **Responsive Multi-device**: Hoạt động mượt mà từ màn hình điện thoại di động (375px), iPad/Tablet đến màn hình Ultra-wide máy tính để bàn (4K).
* **Tuân thủ Craft Rules**: Không dùng gradient-text gây khó đọc, độ tương phản chuẩn WCAG AA, không dùng viền side-tab thô, bảng màu nhất quán và tối ưu hoá chuyển động micro-interactions.
