"use client";
import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { useTheme } from "@/components/ui/useTheme";
import { Icon, BoltMark } from "@/components/ui/Icon";

const driverNav = [
  { href: "/driver", label: "Tổng quan", icon: "chart" },
  { href: "/stations", label: "Tìm trạm sạc", icon: "mappin" },
  { href: "/sessions", label: "Phiên đang sạc", icon: "bolt" },
  { href: "/driver/vehicles", label: "Xe đội Fleet", icon: "car" },
  { href: "/driver/earnings", label: "Thu nhập & Báo cáo", icon: "trending" },
];

export default function DriverShell({ children, title, user }: { children: React.ReactNode; title?: string; user: any }) {
  const router = useRouter();
  const pathname = usePathname();
  const { theme, toggle } = useTheme();
  const [wallet, setWallet] = useState<any>(null);
  const [showMenu, setShowMenu] = useState(false);

  useEffect(() => {
    fetch("/api/wallet")
      .then(r => r.json()).then(d => setWallet(d.wallet))
      .catch(() => {});
  }, []);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" }).catch(() => {});
    localStorage.clear();
    router.push("/login");
  }

  return (
    <div className="min-h-screen pb-20 lg:pb-10 transition-colors" style={{ background: "var(--bg)" }}>
      {/* Top Header - Xanh SM Driver Fleet Branding */}
      <header
        className="sticky top-0 z-40 border-b shadow-md transition-colors"
        style={{
          background: "linear-gradient(90deg, #059669 0%, #0d9488 50%, #0891b2 100%)",
          color: "#ffffff"
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link href="/driver" className="flex items-center gap-3 group">
            <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center shadow-md group-hover:scale-105 transition">
              <BoltMark className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <p className="font-bold tracking-tight text-white font-display text-base">XANH SM DRIVER</p>
                <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-white/20 text-emerald-100 border border-white/20">FLEET</span>
              </div>
              <p className="text-[10px] text-emerald-100/90 leading-none">VinFast EV Network Hub</p>
            </div>
          </Link>

          {/* Right quick stats and actions */}
          <div className="flex items-center gap-2">
            {wallet && (
              <Link
                href="/wallet"
                className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-white/15 hover:bg-white/25 backdrop-blur-md rounded-full text-xs font-bold transition border border-white/20"
              >
                <Icon name="wallet" className="w-3.5 h-3.5" />
                <span className="font-mono">{wallet.balance?.toLocaleString("vi-VN")}</span> ₫
              </Link>
            )}

            <Link
              href="/scan"
              className="p-2 sm:px-3 sm:py-1.5 bg-white/20 hover:bg-white/30 backdrop-blur-md rounded-xl text-xs font-bold flex items-center gap-1.5 transition shadow-sm"
              title="Quét mã QR sạc"
            >
              <Icon name="camera" className="w-4 h-4" />
              <span className="hidden md:inline">Quét QR</span>
            </Link>

            <button
              onClick={toggle}
              className="p-2 bg-white/10 hover:bg-white/20 rounded-xl transition"
              title="Chuyển chế độ sáng/tối"
            >
              <Icon name={theme === "light" ? "moon" : "sun"} className="w-4 h-4 text-amber-300" />
            </button>

            {/* Profile Dropdown */}
            <div className="relative">
              <button
                onClick={() => setShowMenu(!showMenu)}
                className="w-10 h-10 rounded-full bg-white/20 backdrop-blur border-2 border-white/40 flex items-center justify-center text-white font-bold text-sm shadow hover:scale-105 transition"
              >
                {user?.name?.[0]?.toUpperCase() || "D"}
              </button>

              {showMenu && (
                <>
                  <div className="fixed inset-0 z-20" onClick={() => setShowMenu(false)} />
                  <div
                    className="absolute top-full right-0 mt-2 w-64 z-30 rounded-2xl shadow-2xl overflow-hidden animate-fadeIn border"
                    style={{
                      background: "var(--card-bg)",
                      borderColor: "var(--border)",
                      color: "var(--text)"
                    }}
                  >
                    <div className="p-4 border-b" style={{ background: "var(--surface-2)", borderColor: "var(--border)" }}>
                      <p className="font-bold text-sm truncate">{user?.name || "Tài xế"}</p>
                      <p className="text-xs truncate text-muted">{user?.email}</p>
                      <div className="flex items-center gap-2 mt-2">
                        <span className="badge-green text-[10px]">🚗 Tài xế Xanh SM</span>
                        <span className="badge-purple text-[10px]">⭐ {user?.loyaltyTier || "BRONZE"}</span>
                      </div>
                    </div>

                    <div className="py-1">
                      <Link href="/profile" onClick={() => setShowMenu(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-slate-100 dark:hover:bg-slate-800 transition">
                        <Icon name="settings" className="w-4 h-4 text-emerald-600" />
                        <span>Hồ sơ tài xế</span>
                      </Link>
                      <Link href="/wallet" onClick={() => setShowMenu(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-slate-100 dark:hover:bg-slate-800 transition">
                        <Icon name="wallet" className="w-4 h-4 text-emerald-600" />
                        <span>Ví điện tử & Nạp tiền</span>
                      </Link>
                      <Link href="/invoices" onClick={() => setShowMenu(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-slate-100 dark:hover:bg-slate-800 transition">
                        <Icon name="receipt" className="w-4 h-4 text-emerald-600" />
                        <span>Lịch sử hoá đơn</span>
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

        {/* Driver Navigation Bar */}
        <nav className="border-t border-white/10 bg-black/10 backdrop-blur-sm">
          <div className="max-w-7xl mx-auto px-2 sm:px-6 lg:px-8 flex overflow-x-auto scrollbar-hide">
            {driverNav.map(item => {
              const active = pathname === item.href || (item.href !== "/driver" && pathname.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2 px-4 py-3 text-sm transition relative whitespace-nowrap ${
                    active ? "text-white font-bold bg-white/15" : "text-emerald-100 hover:text-white hover:bg-white/5"
                  }`}
                >
                  <Icon name={item.icon} className="w-4 h-4" />
                  <span>{item.label}</span>
                  {active && <div className="absolute bottom-0 inset-x-2 h-0.5 bg-white rounded-full"></div>}
                </Link>
              );
            })}
          </div>
        </nav>

        {title && (
          <div className="border-t border-white/10 px-4 py-2.5 max-w-7xl mx-auto flex items-center justify-between">
            <h1 className="text-base font-bold text-white tracking-tight">{title}</h1>
          </div>
        )}
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 animate-fadeIn">{children}</main>

      {/* Mobile Bottom Bar for Driver */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 backdrop-blur-2xl border-t transition-colors shadow-lg"
        style={{
          background: "color-mix(in srgb, var(--card-bg) 92%, transparent)",
          borderColor: "var(--border)"
        }}
      >
        <div className="grid grid-cols-5 max-w-md mx-auto h-16">
          {driverNav.map(item => {
            const active = pathname === item.href || (item.href !== "/driver" && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative flex flex-col items-center justify-center transition-all ${
                  active ? "text-emerald-600 dark:text-emerald-400 font-semibold" : "text-slate-500 dark:text-slate-400"
                }`}
              >
                {active && (
                  <div className="absolute top-0 inset-x-4 h-0.5 bg-gradient-to-r from-emerald-400 to-teal-500 rounded-b-full"></div>
                )}
                <Icon name={item.icon} className={`w-5 h-5 transition-transform ${active ? "scale-110" : ""}`} />
                <span className="text-[10px] mt-1 truncate max-w-[50px]">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}