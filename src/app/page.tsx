"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon, BoltMark } from "@/components/ui/Icon";
import { useTheme } from "@/components/ui/useTheme";

export default function HomePage() {
  const router = useRouter();
  const { theme, toggle } = useTheme();
  const [user, setUser] = useState<any>(null);
  const [mounted, setMounted] = useState(false);
  const [simPower, setSimPower] = useState(128.4);
  const [simSoc, setSimSoc] = useState(68);

  useEffect(() => {
    setMounted(true);
    const u = localStorage.getItem("user");
    if (u) {
      try {
        setUser(JSON.parse(u));
      } catch {}
    }

    const interval = setInterval(() => {
      setSimPower(120 + Math.random() * 15);
      setSimSoc(s => (s >= 99 ? 45 : s + 1));
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  function goToDashboard() {
    if (!user) { router.push("/login"); return; }
    if (user.role === "ADMIN") router.push("/admin");
    else if (user.role === "TECHNICIAN") router.push("/technician");
    else if (user.role === "DRIVER") router.push("/driver");
    else router.push("/stations");
  }

  async function quickLoginAs(email: string) {
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password: "123456" }),
        credentials: "include"
      });
      const data = await res.json();
      if (res.ok && data.user) {
        localStorage.setItem("user", JSON.stringify(data.user));
        if (data.user.role === "ADMIN") router.push("/admin");
        else if (data.user.role === "TECHNICIAN") router.push("/technician");
        else if (data.user.role === "DRIVER") router.push("/driver");
        else router.push("/stations");
      }
    } catch {}
  }

  const features = [
    {
      icon: "calendar",
      title: "Đặt chỗ thông minh (Smart Booking)",
      desc: "Giữ trước trụ sạc theo khung giờ mong muốn hoặc định kỳ hàng tuần. Bộ đếm thời gian tự động huỷ sau 15 phút nếu người dùng chưa check-in.",
      badge: "Tự động huỷ 15m"
    },
    {
      icon: "camera",
      title: "Quét QR Check-in siêu tốc",
      desc: "Đến trạm, chỉ cần mở camera trong ứng dụng và quét mã QR dán tại trụ để mở khóa cổng sạc và kích hoạt phiên sạc lập tức.",
      badge: "1-Tap Scan"
    },
    {
      icon: "bolt",
      title: "Theo dõi Telemetry Realtime",
      desc: "Giám sát công suất sạc (kW), điện áp, dòng điện, số kWh nạp và phần trăm pin SOC (%) cập nhật trực tiếp theo chuẩn công nghiệp OCPP 1.6-J.",
      badge: "OCPP 1.6-J"
    },
    {
      icon: "wallet",
      title: "Ví điện tử & Cổng VNPay",
      desc: "Tích hợp ví trả trước nội bộ, nạp tiền tiện lợi qua cổng VNPay (Sandbox/QR ngân hàng) và tự động trừ tiền ngay khi hoàn thành phiên sạc.",
      badge: "VNPay Gateway"
    },
    {
      icon: "ticket",
      title: "Voucher & Loyalty 4 Hạng",
      desc: "Hệ thống tích điểm đổi quà với 4 cấp bậc thành viên: Bronze, Silver, Gold và Platinum. Hàng ngàn mã giảm giá theo % hoặc tiền mặt.",
      badge: "4 Tiers Rewards"
    },
    {
      icon: "car",
      title: "Quản trị Đội xe (Fleet Engine)",
      desc: "Giải pháp chuyên sâu cho các hãng taxi điện như Xanh SM và logistics. Áp dụng mức chiết khấu riêng, phân bổ xe và quản lý tài xế tập trung.",
      badge: "Fleet 15% Off"
    },
    {
      icon: "wrench",
      title: "Điều phối Bảo trì Thực địa",
      desc: "Hệ thống tiếp nhận phiếu sự cố (ticket), phân cấp ưu tiên nghiêm ngặt và điều phối kỹ thuật viên xử lý bảo trì trạm sạc nhanh chóng.",
      badge: "Ticket Workflow"
    },
    {
      icon: "chart",
      title: "Bảng điều khiển Giám sát HQ",
      desc: "Phân tích doanh thu theo ngày/tháng, biểu đồ phụ tải điện cao/thấp điểm (Time-of-Use) và luồng giám sát trạm realtime bằng SSE.",
      badge: "SSE Stream"
    },
    {
      icon: "link",
      title: "Webhooks & API Keys",
      desc: "Cung cấp nền tảng mở cho bên thứ ba, tích hợp các đối tác dịch vụ xe điện qua cơ chế API Keys bảo mật và webhook event-driven.",
      badge: "RESTful API"
    }
  ];

  return (
    <div className="min-h-screen transition-colors duration-200" style={{ background: "var(--bg)" }}>
      {/* HEADER BAR */}
      <header
        className="sticky top-0 z-50 backdrop-blur-xl border-b transition-colors"
        style={{
          background: "color-mix(in srgb, var(--card-bg) 85%, transparent)",
          borderColor: "var(--border)"
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="absolute inset-0 bg-emerald-400 rounded-xl blur-md opacity-50"></div>
              <div className="relative w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-400 via-teal-500 to-cyan-600 flex items-center justify-center text-white shadow-lg">
                <BoltMark className="w-6 h-6" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-lg font-display tracking-tight">V-GREEN</span>
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
                  SMART NETWORK
                </span>
              </div>
              <p className="text-xs text-muted leading-none">Hệ thống Quản lý Mạng lưới Trạm sạc Xe điện</p>
            </div>
          </div>

          <nav className="flex items-center gap-2 sm:gap-4">
            <a href="#features" className="hidden md:inline-block text-sm font-medium text-muted hover:text-emerald-600 transition">
              Tính năng
            </a>
            <a href="#roles" className="hidden md:inline-block text-sm font-medium text-muted hover:text-emerald-600 transition">
              4 Phân hệ
            </a>
            <a href="#stats" className="hidden md:inline-block text-sm font-medium text-muted hover:text-emerald-600 transition">
              Số liệu mạng lưới
            </a>

            <button
              onClick={toggle}
              className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              title="Chuyển chế độ sáng/tối"
            >
              <Icon name={theme === "light" ? "moon" : "sun"} className="w-5 h-5 text-amber-500" />
            </button>

            {mounted && user ? (
              <button onClick={goToDashboard} className="btn-primary">
                <span>Vào hệ thống</span>
                <Icon name="arrowright" className="w-4 h-4" />
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <Link href="/login" className="btn-secondary">
                  Đăng nhập
                </Link>
                <Link href="/register" className="btn-primary hidden sm:inline-flex">
                  Đăng ký
                </Link>
              </div>
            )}
          </nav>
        </div>
      </header>

      {/* HERO SECTION */}
      <section className="relative overflow-hidden py-16 lg:py-24 border-b" style={{ borderColor: "var(--border)" }}>
        {/* Cyber Glow background decorations */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-gradient-to-br from-emerald-500/15 via-cyan-500/10 to-transparent blur-3xl pointer-events-none rounded-full"></div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid lg:grid-cols-12 gap-12 items-center">
            {/* Left Narrative */}
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border shadow-sm"
                style={{
                  background: "var(--accent-soft)",
                  borderColor: "var(--accent-border)",
                  color: "var(--accent-strong)"
                }}
              >
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                <span className="text-xs font-bold uppercase tracking-wider">Hệ thống Quản lý Sạc EV Thông minh #1</span>
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black font-display tracking-tight leading-[1.1]">
                Nền tảng vận hành trạm sạc xe điện{" "}
                <span className="text-emerald-600 dark:text-emerald-400">
                  toàn diện & hiện đại
                </span>
              </h1>

              <p className="text-lg sm:text-xl text-muted leading-relaxed max-w-2xl">
                Kết nối liền mạch chủ xe điện cá nhân, tài xế đội xe Xanh SM và đơn vị vận hành trạm sạc qua hệ sinh thái chuẩn OCPP 1.6-J, telemetry realtime, đặt chỗ thông minh và thanh toán ví điện tử.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <Link href="/stations" className="btn-primary text-base !px-6 !py-3">
                  <Icon name="mappin" className="w-5 h-5" />
                  <span>Xem bản đồ trạm sạc</span>
                </Link>
                <Link href="/login" className="btn-secondary text-base !px-6 !py-3">
                  <Icon name="users" className="w-5 h-5 text-emerald-600" />
                  <span>Dùng thử 4 tài khoản Demo</span>
                </Link>
              </div>

              {/* Trust signals */}
              <div className="grid grid-cols-3 gap-4 pt-6 border-t" style={{ borderColor: "var(--border)" }}>
                <div>
                  <p className="text-2xl font-bold font-display text-emerald-600 dark:text-emerald-400">100%</p>
                  <p className="text-xs text-muted">Chuẩn hóa OCPP 1.6-J</p>
                </div>
                <div>
                  <p className="text-2xl font-bold font-display text-cyan-600 dark:text-cyan-400">15%</p>
                  <p className="text-xs text-muted">Ưu đãi Đội xe Fleet</p>
                </div>
                <div>
                  <p className="text-2xl font-bold font-display text-amber-600 dark:text-amber-400">4 Tiers</p>
                  <p className="text-xs text-muted">Tích điểm Loyalty</p>
                </div>
              </div>
            </div>

            {/* Right: Live Interactive Charger HUD Card */}
            <div className="lg:col-span-5">
              <div className="card volt-line p-6 sm:p-7 shadow-2xl relative overflow-hidden backdrop-blur-xl border-2"
                style={{
                  background: "var(--card-bg)",
                  borderColor: "var(--border)"
                }}
              >
                {/* Header of HUD */}
                <div className="flex items-center justify-between mb-5">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white shadow-md">
                      <BoltMark className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="font-bold text-sm">Trạm V-GREEN Landmark 81</p>
                      <p className="text-xs text-muted">Trụ DC Supercharge #A-02</p>
                    </div>
                  </div>
                  <span className="badge-emerald animate-pulse text-xs">
                    ● Live Telemetry
                  </span>
                </div>

                {/* Battery SOC & Energy Display */}
                <div className="p-5 rounded-2xl mb-5 text-white relative overflow-hidden"
                  style={{
                    background: "linear-gradient(135deg, #065f46 0%, #047857 50%, #0891b2 100%)"
                  }}
                >
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <p className="text-xs text-emerald-200 uppercase tracking-wider font-semibold">Trạng thái sạc pin (SOC)</p>
                      <p className="text-3xl sm:text-4xl font-bold font-display mt-0.5">{simSoc}%</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-emerald-200 uppercase tracking-wider font-semibold">Công suất tức thời</p>
                      <p className="text-2xl sm:text-3xl font-bold font-mono mt-0.5">{simPower.toFixed(1)} <span className="text-sm">kW</span></p>
                    </div>
                  </div>

                  {/* Battery Bar with animated shine */}
                  <div className="space-y-1.5">
                    <div className="h-3.5 bg-black/30 rounded-full overflow-hidden p-0.5 border border-white/20">
                      <div
                        className="h-full bg-gradient-to-r from-emerald-300 via-teal-200 to-white rounded-full transition-all duration-700 shadow-lg"
                        style={{ width: `${simSoc}%` }}
                      ></div>
                    </div>
                    <div className="flex justify-between text-[11px] text-emerald-100 font-mono">
                      <span>42.8 kWh nạp</span>
                      <span>~14 phút còn lại</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 mt-4 pt-4 border-t border-white/15 text-center text-xs">
                    <div>
                      <p className="text-emerald-200 text-[10px]">Điện áp</p>
                      <p className="font-bold font-mono mt-0.5">398.2 V</p>
                    </div>
                    <div>
                      <p className="text-emerald-200 text-[10px]">Dòng điện</p>
                      <p className="font-bold font-mono mt-0.5">322.5 A</p>
                    </div>
                    <div>
                      <p className="text-emerald-200 text-[10px]">Tạm tính</p>
                      <p className="font-bold font-mono mt-0.5">149.800 ₫</p>
                    </div>
                  </div>
                </div>

                {/* Connector Bay Quick Status */}
                <div className="space-y-2.5">
                  <p className="text-xs font-bold uppercase tracking-wider text-muted">Trạng thái các trụ lân cận</p>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="p-2.5 rounded-xl border flex items-center justify-between text-xs" style={{ background: "var(--surface-2)", borderColor: "var(--border)" }}>
                      <span className="font-medium">Trụ A-01 (150kW)</span>
                      <span className="badge-emerald text-[10px]">Trống</span>
                    </div>
                    <div className="p-2.5 rounded-xl border flex items-center justify-between text-xs" style={{ background: "var(--surface-2)", borderColor: "var(--border)" }}>
                      <span className="font-medium">Trụ A-03 (60kW)</span>
                      <span className="badge-amber text-[10px]">Đang sạc</span>
                    </div>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t" style={{ borderColor: "var(--border)" }}>
                  <Link href="/stations" className="btn-primary w-full">
                    <Icon name="search" className="w-4 h-4" />
                    <span>Tìm trạm sạc gần bạn ngay</span>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* METRICS & NETWORK SCALE */}
      <section id="stats" className="py-12 border-b" style={{ background: "var(--surface-2)", borderColor: "var(--border)" }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
            {[
              { val: "50+", label: "Trạm sạc phủ rộng", sub: "TP.HCM, Hà Nội & Cao tốc" },
              { val: "300+", label: "Trụ sạc DC / AC", sub: "Chuẩn CCS2, CHAdeMO, Type 2" },
              { val: "99.8%", label: "Uptime hệ thống", sub: "Giám sát bảo trì tự động 24/7" },
              { val: "100K+", label: "Phiên sạc an toàn", sub: "Thanh toán ví & VNPay tức thì" },
            ].map((m) => (
              <div key={m.label} className="p-4">
                <p className="text-3xl sm:text-4xl lg:text-5xl font-black font-display text-emerald-600 dark:text-emerald-400">
                  {m.val}
                </p>
                <p className="font-bold text-sm sm:text-base mt-2">{m.label}</p>
                <p className="text-xs text-muted mt-0.5">{m.sub}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4 ROLES INTERACTIVE SHOWCASE */}
      <section id="roles" className="py-16 lg:py-24 border-b" style={{ borderColor: "var(--border)" }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-14">
            <span className="badge-emerald mb-3">Phân hệ trải nghiệm đa vai trò</span>
            <h2 className="text-3xl sm:text-4xl font-extrabold font-display">
              Thiết kế chuyên biệt cho từng người dùng
            </h2>
            <p className="mt-3 text-muted text-base">
              Một hệ thống duy nhất, 4 giao diện tối ưu hóa tuyệt đối cho từng nhóm tác vụ trong mạng lưới xe điện. Click vào nút demo để trải nghiệm trực tiếp!
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                role: "Khách hàng cá nhân",
                sub: "Customer",
                email: "customer@evcharge.com",
                color: "from-emerald-500 to-teal-600",
                icon: "users",
                perks: [
                  "Bản đồ trạm sạc & Lọc chuẩn sạc",
                  "Đặt chỗ trước & Quét QR 1-chạm",
                  "Ví điện tử VNPay & Nạp thẻ",
                  "Tích điểm Loyalty & Đổi Voucher"
                ],
                tag: "Phổ biến nhất"
              },
              {
                role: "Tài xế Đội xe",
                sub: "Xanh SM / Fleet",
                email: "driver@xanhsm.com",
                color: "from-cyan-500 to-blue-600",
                icon: "car",
                perks: [
                  "Quản lý danh sách xe dịch vụ",
                  "Chiết khấu giá sạc Fleet 15%",
                  "Báo cáo chi phí năng lượng",
                  "Lịch sử sạc & Thống kê ca chạy"
                ],
                tag: "Tiết kiệm 15%"
              },
              {
                role: "Kỹ thuật viên Trạm",
                sub: "Technician Field",
                email: "tech@evcharge.com",
                color: "from-amber-500 to-orange-600",
                icon: "wrench",
                perks: [
                  "Tiếp nhận Ticket sự cố khẩn cấp",
                  "Kiểm tra Heartbeat & Sức khỏe trụ",
                  "Cập nhật tiến độ bảo trì thực địa",
                  "Ghi nhật ký thay thế linh kiện"
                ],
                tag: "Vận hành 24/7"
              },
              {
                role: "Quản trị viên Hệ thống",
                sub: "Admin HQ",
                email: "admin@evcharge.com",
                color: "from-cyan-600 via-teal-700 to-slate-900",
                icon: "shield",
                perks: [
                  "Giám sát Realtime SSE toàn mạng lưới",
                  "Cấu hình biểu giá điện Time-of-Use",
                  "Báo cáo doanh thu & Dòng tiền",
                  "Quản lý người dùng, Webhooks & API"
                ],
                tag: "Toàn quyền HQ"
              }
            ].map(r => (
              <div
                key={r.role}
                className="card volt-line p-6 flex flex-col justify-between hover:shadow-xl transition-all duration-300 group relative overflow-hidden"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${r.color} flex items-center justify-center text-white shadow-lg group-hover:scale-110 transition-transform duration-300`}>
                      <Icon name={r.icon} className="w-6 h-6" />
                    </div>
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700">
                      {r.tag}
                    </span>
                  </div>

                  <h3 className="font-bold text-lg font-display">{r.role}</h3>
                  <p className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold mb-4">{r.sub}</p>

                  <ul className="space-y-2.5 text-xs text-muted mb-6">
                    {r.perks.map(p => (
                      <li key={p} className="flex items-start gap-2">
                        <Icon name="check" className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{p}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-4 border-t" style={{ borderColor: "var(--border)" }}>
                  <button
                    onClick={() => quickLoginAs(r.email)}
                    className="btn-secondary w-full text-xs font-bold !py-2 justify-center group-hover:border-emerald-500 group-hover:text-emerald-600 transition"
                  >
                    <span>Trải nghiệm Demo</span>
                    <Icon name="arrowright" className="w-3.5 h-3.5" />
                  </button>
                  <p className="text-[10px] text-center text-muted font-mono mt-2 truncate">
                    {r.email}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <p className="text-center text-xs text-muted mt-8">
            Mật khẩu mặc định cho toàn bộ tài khoản demo: <code className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-emerald-600 font-bold border border-slate-200 dark:border-slate-700">123456</code>
          </p>
        </div>
      </section>

      {/* BENTO GRID: COMPREHENSIVE FEATURES */}
      <section id="features" className="py-16 lg:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-14">
            <span className="badge-cyan mb-3">Tính năng cốt lõi</span>
            <h2 className="text-3xl sm:text-4xl font-extrabold font-display">
              Giải pháp sạc xe điện thông minh toàn diện
            </h2>
            <p className="mt-3 text-muted text-base">
              Tích hợp đầy đủ từ phần cứng sạc, luồng tính cước linh hoạt đến trải nghiệm người dùng hiện đại nhất.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map(f => (
              <div
                key={f.title}
                className="card card-hover p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-11 h-11 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-500/20">
                      <Icon name={f.icon} className="w-6 h-6" />
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-muted">
                      {f.badge}
                    </span>
                  </div>
                  <h3 className="font-bold text-base font-display mb-2">{f.title}</h3>
                  <p className="text-sm text-muted leading-relaxed">{f.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CALL TO ACTION BANNER */}
      <section className="py-12 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-12">
        <div
          className="rounded-3xl p-8 sm:p-12 text-white relative overflow-hidden shadow-2xl"
          style={{
            background: "linear-gradient(135deg, #059669 0%, #0d9488 45%, #0891b2 100%)"
          }}
        >
          <div className="absolute top-0 right-0 w-96 h-96 bg-white/10 rounded-full blur-3xl pointer-events-none"></div>
          <div className="relative z-10 max-w-2xl space-y-4">
            <span className="inline-block px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-xs font-bold uppercase tracking-wider text-emerald-100 border border-white/20">
              ⚡ Ưu đãi thành viên mới
            </span>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black font-display leading-tight">
              Sẵn sàng gia nhập mạng sạc xanh thông minh?
            </h2>
            <p className="text-emerald-50 text-base sm:text-lg leading-relaxed">
              Đăng ký tài khoản chỉ trong 30 giây để nhận ngay voucher <span className="font-bold underline text-white">WELCOME50</span> giảm 50% cho phiên sạc đầu tiên và bắt đầu tích điểm nâng hạng!
            </p>
            <div className="flex flex-wrap gap-3.5 pt-2">
              <Link href="/register" className="btn-secondary !bg-white !text-emerald-800 !font-bold !px-6 !py-3 hover:!bg-emerald-50 transition shadow-lg">
                Đăng ký tài khoản miễn phí
              </Link>
              <Link href="/stations" className="btn-secondary !bg-emerald-800/40 !text-white !border-white/30 !px-6 !py-3 hover:!bg-emerald-800/60 transition">
                Tìm trạm sạc quanh đây
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t py-10 transition-colors" style={{ background: "var(--card-bg)", borderColor: "var(--border)" }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-6 text-sm text-muted">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white shadow-sm">
              <BoltMark className="w-4 h-4" />
            </div>
            <div>
              <span className="font-bold text-slate-800 dark:text-slate-200">V-GREEN Smart EV Charging Network</span>
              <span className="text-xs block">Phát triển trên nền tảng Next.js 14, Prisma ORM & OCPP 1.6-J</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs">
            <Link href="/stations" className="hover:text-emerald-600 transition">Bản đồ trạm sạc</Link>
            <Link href="/login" className="hover:text-emerald-600 transition">Đăng nhập</Link>
            <Link href="/register" className="hover:text-emerald-600 transition">Đăng ký</Link>
            <a href="https://github.com/H-thanh0603/Smart-EV-Charging-Network-Management" target="_blank" rel="noopener noreferrer" className="hover:text-emerald-600 transition flex items-center gap-1">
              <span>GitHub Repository</span>
              <Icon name="arrowright" className="w-3 h-3" />
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}