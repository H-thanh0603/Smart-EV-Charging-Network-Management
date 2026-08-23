"use client";
import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { useTheme } from "@/components/ui/useTheme";
import { Icon, BoltMark } from "@/components/ui/Icon";

const customerNav = [
  { href: "/stations", label: "Trạm sạc", icon: "mappin" },
  { href: "/reservations", label: "Đặt chỗ", icon: "calendar" },
  { href: "/sessions", label: "Phiên sạc", icon: "bolt" },
  { href: "/invoices", label: "Hoá đơn", icon: "receipt" },
  { href: "/wallet", label: "Ví tiền", icon: "wallet" },
];

const moreNav = [
  { href: "/vouchers", label: "Mã giảm giá (Voucher)", icon: "ticket" },
  { href: "/loyalty", label: "Khách hàng thân thiết", icon: "star" },
  { href: "/history", label: "Lịch sử sạc & Thống kê", icon: "chart" },
];

export default function CustomerShell({ children, title, user }: { children: React.ReactNode; title?: string; user: any }) {
  const router = useRouter();
  const pathname = usePathname();
  const { theme, toggle } = useTheme();
  const [unreadCount, setUnreadCount] = useState(0);
  const [walletBalance, setWalletBalance] = useState<number | null>(null);
  const [showMenu, setShowMenu] = useState(false);

  useEffect(() => {
    fetch("/api/notifications")
      .then(r => r.json()).then(d => setUnreadCount(Array.isArray(d) ? d.filter((n: any) => !n.read).length : 0))
      .catch(() => {});
    fetch("/api/wallet")
      .then(r => r.json()).then(d => setWalletBalance(d.wallet?.balance ?? 0))
      .catch(() => {});
  }, []);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" }).catch(() => {});
    localStorage.removeItem("user");
    router.push("/login");
  }

  return (
    <div className="min-h-screen pb-20 lg:pb-10 transition-colors duration-200" style={{ background: "var(--bg)" }}>
      {/* TOP BAR */}
      <header className="sticky top-0 z-40 backdrop-blur-xl border-b transition-colors"
        style={{
          background: "color-mix(in srgb, var(--card-bg) 85%, transparent)",
          borderColor: "var(--border)"
        }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link href="/stations" className="flex items-center gap-3 group">
            <div className="relative">
              <div className="absolute inset-0 bg-emerald-400 rounded-xl blur-md opacity-40 group-hover:opacity-70 transition duration-300"></div>
              <div className="relative w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-400 via-teal-500 to-cyan-600 flex items-center justify-center text-white shadow-md group-hover:scale-105 transition duration-300">
                <BoltMark className="w-5 h-5" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-bold tracking-tight text-base font-display">V-GREEN</span>
                <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">EV</span>
              </div>
              <p className="text-[11px] leading-none" style={{ color: "var(--text-muted)" }}>Smart Charging</p>
            </div>
          </Link>

          {/* DESKTOP NAV */}
          <nav className="hidden lg:flex items-center gap-1.5 p-1 rounded-xl" style={{ background: "var(--surface-2)", border: "1px solid var(--border)" }}>
            {customerNav.map(item => {
              const active = pathname === item.href || (item.href !== "/stations" && pathname.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition-all flex items-center gap-2 ${
                    active
                      ? "bg-emerald-500 text-white shadow-sm shadow-emerald-500/30"
                      : "text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-200/50 dark:hover:bg-slate-700/50"
                  }`}
                >
                  <Icon name={item.icon} className="w-4 h-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* RIGHT UTILITIES */}
          <div className="flex items-center gap-2">
            {walletBalance !== null && (
              <Link
                href="/wallet"
                className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold hover:opacity-90 transition border shadow-sm"
                style={{
                  background: "var(--accent-soft)",
                  color: "var(--accent-strong)",
                  borderColor: "var(--accent-border)"
                }}
              >
                <Icon name="wallet" className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span className="font-mono">{walletBalance.toLocaleString("vi-VN")}</span>
                <span className="opacity-75">₫</span>
              </Link>
            )}

            <Link
              href="/scan"
              className="p-2 sm:px-3 sm:py-1.5 rounded-lg flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/20 transition shadow-sm"
              title="Quét mã QR tại trụ sạc"
            >
              <Icon name="camera" className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span className="hidden md:inline">Quét QR</span>
            </Link>

            <Link
              href="/notifications"
              className="relative p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              aria-label="Thông báo"
            >
              <Icon name="bell" className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 w-4 h-4 bg-rose-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center animate-pulse">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </Link>

            <button
              onClick={toggle}
              className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              aria-label="Chuyển đổi giao diện Sáng/Tối"
              title={theme === "light" ? "Bật Dark mode" : "Bật Light mode"}
            >
              <Icon name={theme === "light" ? "moon" : "sun"} className="w-5 h-5 text-amber-500" />
            </button>

            {/* USER MENU */}
            <div className="relative">
              <button
                onClick={() => setShowMenu(!showMenu)}
                className="w-9 h-9 rounded-full bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center text-white font-bold text-sm shadow-md hover:scale-105 transition border-2 border-white dark:border-slate-800"
              >
                {user?.name?.[0]?.toUpperCase() || "U"}
              </button>

              {showMenu && (
                <>
                  <div className="fixed inset-0 z-20" onClick={() => setShowMenu(false)} />
                  <div
                    className="absolute top-full right-0 mt-2 w-64 z-30 rounded-2xl shadow-2xl overflow-hidden animate-fadeIn border"
                    style={{
                      background: "var(--card-bg)",
                      borderColor: "var(--border)"
                    }}
                  >
                    <div className="p-4 border-b" style={{ background: "var(--surface-2)", borderColor: "var(--border)" }}>
                      <p className="font-bold text-sm truncate">{user?.name || "Người dùng"}</p>
                      <p className="text-xs truncate opacity-70" style={{ color: "var(--text-muted)" }}>{user?.email}</p>
                      <div className="flex items-center gap-2 mt-2">
                        <span className="badge-purple text-[10px]">
                          ⭐ {user?.loyaltyTier || "BRONZE"}
                        </span>
                        <span className="text-[10px] text-muted">
                          {user?.role === "ADMIN" ? "⚡ Admin" : user?.role === "DRIVER" ? "🚗 Tài xế" : user?.role === "TECHNICIAN" ? "🔧 Kỹ thuật" : "Khách hàng"}
                        </span>
                      </div>
                    </div>

                    <div className="py-1">
                      {moreNav.map(item => (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setShowMenu(false)}
                          className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-slate-100 dark:hover:bg-slate-800/60 transition"
                        >
                          <Icon name={item.icon} className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                          <span>{item.label}</span>
                        </Link>
                      ))}
                      <Link
                        href="/profile"
                        onClick={() => setShowMenu(false)}
                        className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-slate-100 dark:hover:bg-slate-800/60 transition border-t"
                        style={{ borderColor: "var(--border)" }}
                      >
                        <Icon name="settings" className="w-4 h-4" />
                        <span>Cài đặt tài khoản</span>
                      </Link>
                    </div>

                    <div className="p-2 border-t" style={{ borderColor: "var(--border)" }}>
                      <button
                        onClick={logout}
                        className="w-full flex items-center justify-center gap-2 px-3 py-2 text-sm font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-xl transition"
                      >
                        <Icon name="logout" className="w-4 h-4" />
                        <span>Đăng xuất</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {title && (
          <div className="lg:hidden border-t px-4 py-2.5 flex items-center justify-between" style={{ borderColor: "var(--border)", background: "var(--surface-2)" }}>
            <h1 className="text-base font-bold tracking-tight">{title}</h1>
          </div>
        )}
      </header>

      {/* MAIN VIEWPORT CONTAINER */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 animate-fadeIn">{children}</main>

      {/* MOBILE BOTTOM NAVIGATION BAR */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 backdrop-blur-2xl border-t transition-colors shadow-lg"
        style={{
          background: "color-mix(in srgb, var(--card-bg) 92%, transparent)",
          borderColor: "var(--border)"
        }}
      >
        <div className="grid grid-cols-5 max-w-md mx-auto h-16">
          {customerNav.map(item => {
            const active = pathname === item.href || (item.href !== "/stations" && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative flex flex-col items-center justify-center transition-all ${
                  active ? "text-emerald-600 dark:text-emerald-400 font-semibold" : "text-slate-500 dark:text-slate-400 hover:text-slate-800"
                }`}
              >
                {active && (
                  <div className="absolute top-0 inset-x-4 h-0.5 bg-gradient-to-r from-emerald-400 to-teal-500 rounded-b-full"></div>
                )}
                <Icon name={item.icon} className={`w-5 h-5 transition-transform ${active ? "scale-110" : ""}`} />
                <span className="text-[10px] mt-1">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* FLOATING ACTION BUTTON (SCAN QR) */}
      <Link
        href="/scan"
        aria-label="Quét mã QR"
        className="lg:hidden fixed bottom-20 right-4 z-40 w-13 h-13 p-3.5 rounded-full bg-gradient-to-br from-emerald-400 via-teal-500 to-cyan-600 shadow-xl shadow-emerald-500/40 text-white flex items-center justify-center hover:scale-105 active:scale-95 transition-transform"
      >
        <Icon name="camera" className="w-6 h-6" />
      </Link>
    </div>
  );
}