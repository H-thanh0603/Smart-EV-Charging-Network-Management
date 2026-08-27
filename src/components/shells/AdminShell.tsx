"use client";
import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { useTheme } from "@/components/ui/useTheme";
import { Icon, BoltMark } from "@/components/ui/Icon";

const adminNav = [
  { href: "/admin", label: "Tổng quan điều hành", icon: "chart", group: "main" },
  { href: "/admin/stations", label: "Mạng lưới trạm & trụ", icon: "building", group: "main" },
  { href: "/admin/live", label: "Giám sát Realtime SSE", icon: "radio", group: "main" },
  { href: "/admin/users", label: "Người dùng & Phân quyền", icon: "users", group: "main" },
  { href: "/admin/fleets", label: "Đội xe Doanh nghiệp", icon: "car", group: "main" },
  { href: "/admin/onboarding", label: "Đăng ký Trạm sạc", icon: "clipboard", group: "main" },
  { href: "/admin/sla", label: "SLA Dashboard", icon: "gauge", group: "main" },
  { href: "/admin/maintenance", label: "Phiếu bảo trì & Ticket", icon: "wrench", group: "ops" },
  { href: "/admin/tariffs", label: "Biểu giá điện Time-of-Use", icon: "bolt", group: "ops" },
  { href: "/admin/reviews", label: "Kiểm duyệt đánh giá", icon: "star", group: "ops" },
  { href: "/admin/disputes", label: "Khiếu nại & Tranh chấp", icon: "message", group: "ops" },
  { href: "/admin/vouchers", label: "Chương trình Voucher", icon: "ticket", group: "biz" },
  { href: "/admin/loyalty", label: "Điểm thưởng & Hạng", icon: "star", group: "biz" },
  { href: "/admin/payments", label: "Giao dịch thanh toán", icon: "bank", group: "biz" },
  { href: "/admin/revenue", label: "Báo cáo doanh thu", icon: "trending", group: "biz" },
  { href: "/admin/revenue-report", label: "Phân bổ doanh thu", icon: "chart", group: "biz" },
  { href: "/admin/webhooks", label: "Webhooks đối tác", icon: "link", group: "tech" },
  { href: "/admin/apikeys", label: "API Keys tích hợp", icon: "key", group: "tech" },
];

const groups = { main: "Điều hành & Mạng lưới", ops: "Vận hành & Kỹ thuật", biz: "Kinh doanh & Tài chính", tech: "Tích hợp & Hệ thống" };

export default function AdminShell({ children, title, user }: { children: React.ReactNode; title?: string; user: any }) {
  const router = useRouter();
  const pathname = usePathname();
  const { theme, toggle } = useTheme();
  const [stats, setStats] = useState<any>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    fetch("/api/admin/stats")
      .then(r => r.json()).then(setStats).catch(() => {});
  }, []);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" }).catch(() => {});
    localStorage.removeItem("user");
    router.push("/login");
  }

  const grouped: Record<string, any[]> = {};
  adminNav.forEach(item => {
    if (!grouped[item.group]) grouped[item.group] = [];
    grouped[item.group].push(item);
  });

  return (
    <div className="min-h-screen flex transition-colors" style={{ background: "var(--bg)" }}>
      {/* SIDEBAR — Deep Space Command Center */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 transform transition-transform duration-300 ease-in-out lg:translate-x-0 flex flex-col ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
        style={{
          background: "linear-gradient(180deg, #0b1322 0%, #070d18 100%)",
          borderRight: "1px solid rgba(255, 255, 255, 0.08)"
        }}
      >
        {/* Header Branding */}
        <div className="h-16 flex items-center justify-between px-6 border-b border-white/10 shrink-0">
          <Link href="/admin" className="flex items-center gap-3 group">
            <div className="relative">
              <div className="absolute inset-0 bg-emerald-400 rounded-xl blur-md opacity-40 group-hover:opacity-75 transition"></div>
              <div className="relative w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-400 via-teal-500 to-cyan-600 flex items-center justify-center text-white shadow-lg">
                <BoltMark className="w-5 h-5" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <p className="font-bold text-white font-display tracking-tight text-base">V-GREEN</p>
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">HQ</span>
              </div>
              <p className="text-[10px] text-slate-400">Network Command</p>
            </div>
          </Link>

          <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-slate-400 hover:text-white p-1">
            <Icon name="x" className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Navigation */}
        <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto custom-scroll">
          {Object.entries(grouped).map(([gk, items]) => (
            <div key={gk}>
              <p className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {groups[gk as keyof typeof groups]}
              </p>
              <div className="space-y-0.5">
                {items.map(item => {
                  const active = pathname === item.href || (item.href !== "/admin" && pathname.startsWith(item.href + "/"));
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setSidebarOpen(false)}
                      className={`flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-all relative ${
                        active
                          ? "bg-gradient-to-r from-emerald-500/20 to-teal-500/10 text-emerald-300 border border-emerald-500/30 shadow-sm"
                          : "text-slate-300/80 hover:bg-white/5 hover:text-white"
                      }`}
                    >
                      {active && (
                        <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 bg-gradient-to-b from-emerald-400 to-cyan-400 rounded-r-full"></div>
                      )}
                      <Icon name={item.icon} className={`w-4 h-4 ${active ? "text-emerald-400" : "text-slate-400"}`} />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}

          <div className="pt-3 border-t border-white/10">
            <p className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">Chế độ người dùng</p>
            <Link
              href="/stations"
              onClick={() => setSidebarOpen(false)}
              className="flex items-center gap-3 px-3 py-2 rounded-xl text-sm text-slate-300/80 hover:bg-white/5 hover:text-emerald-300 transition"
            >
              <Icon name="smartphone" className="w-4 h-4 text-emerald-400" />
              <span>Giao diện Khách hàng</span>
            </Link>
          </div>
        </nav>

        {/* Footer User Info & Actions */}
        <div className="p-4 border-t border-white/10 bg-black/40 backdrop-blur shrink-0">
          <div className="flex items-center gap-3 mb-3 p-2 rounded-xl bg-white/5 border border-white/5">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-emerald-400 to-cyan-500 flex items-center justify-center text-white font-bold text-sm shadow">
              {user?.name?.[0]?.toUpperCase() || "A"}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-white truncate">{user?.name || "Admin"}</p>
              <p className="text-xs text-emerald-300/80 truncate">⚡ Quản trị hệ thống</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 mb-2">
            <Link
              href="/profile"
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs text-slate-200 bg-white/10 hover:bg-white/20 transition font-medium"
            >
              <Icon name="settings" className="w-3.5 h-3.5" />
              <span>Cài đặt</span>
            </Link>
            <button
              onClick={toggle}
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs text-slate-200 bg-white/10 hover:bg-white/20 transition font-medium"
            >
              <Icon name={theme === "light" ? "moon" : "sun"} className="w-3.5 h-3.5 text-amber-400" />
              <span>{theme === "light" ? "Tối" : "Sáng"}</span>
            </button>
          </div>
          <button
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-rose-300 hover:text-white bg-rose-500/20 hover:bg-rose-600/40 border border-rose-500/30 transition"
          >
            <Icon name="logout" className="w-3.5 h-3.5" />
            <span>Đăng xuất</span>
          </button>
        </div>
      </aside>

      {/* Backdrop for Mobile */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden animate-fadeIn" onClick={() => setSidebarOpen(false)} />
      )}

      {/* MAIN CONTENT AREA */}
      <div className="flex-1 lg:ml-72 flex flex-col min-w-0">
        {/* Sticky Command Top Bar */}
        <header
          className="sticky top-0 z-30 backdrop-blur-xl border-b transition-colors"
          style={{
            background: "color-mix(in srgb, var(--card-bg) 85%, transparent)",
            borderColor: "var(--border)"
          }}
        >
          <div className="px-4 lg:px-8 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                aria-label="Mở Menu"
              >
                <Icon name="menu" className="w-5 h-5" />
              </button>
              <div>
                <h1 className="text-lg lg:text-xl font-bold tracking-tight truncate">{title || "Admin Dashboard"}</h1>
                <p className="text-xs hidden sm:block" style={{ color: "var(--text-muted)" }}>
                  {new Date().toLocaleDateString("vi-VN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
                </p>
              </div>
            </div>

            {/* Quick Live Stats Pill Row */}
            {stats && (
              <div className="hidden xl:flex items-center gap-2.5">
                {[
                  { label: "Trạm sạc", value: stats.totalStations || 0, icon: "building", color: "from-emerald-500 to-teal-600" },
                  { label: "Đang sạc", value: stats.activeSessions || 0, icon: "bolt", color: "from-cyan-500 to-blue-600" },
                  { label: "Người dùng", value: stats.totalUsers || 0, icon: "users", color: "from-teal-600 to-cyan-700" },
                  { label: "Doanh thu", value: (stats.totalRevenue ? (stats.totalRevenue / 1000000).toFixed(1) + "M ₫" : "0 ₫"), icon: "trending", color: "from-amber-500 to-orange-600" },
                ].map(s => (
                  <div
                    key={s.label}
                    className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl border shadow-sm"
                    style={{ background: "var(--surface-2)", borderColor: "var(--border)" }}
                  >
                    <div className={`w-6 h-6 rounded-lg bg-gradient-to-br ${s.color} flex items-center justify-center text-white text-xs shadow-sm`}>
                      <Icon name={s.icon} className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <p className="text-[10px] uppercase font-bold tracking-wider leading-none" style={{ color: "var(--text-muted)" }}>{s.label}</p>
                      <p className="text-xs font-bold leading-tight font-mono mt-0.5">{s.value}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center gap-2">
              <Link
                href="/notifications"
                className="relative p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                <Icon name="bell" className="w-5 h-5" />
              </Link>
              <button
                onClick={toggle}
                className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                title="Chuyển chế độ sáng/tối"
              >
                <Icon name={theme === "light" ? "moon" : "sun"} className="w-5 h-5 text-amber-500" />
              </button>
            </div>
          </div>
        </header>

        {/* Content Viewport */}
        <main className="p-4 lg:p-8 animate-fadeIn flex-1">{children}</main>
      </div>
    </div>
  );
}