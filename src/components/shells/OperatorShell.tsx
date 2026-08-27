"use client";
import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { useTheme } from "@/components/ui/useTheme";
import { Icon, BoltMark } from "@/components/ui/Icon";

const operatorNav = [
  { href: "/operator", label: "Tổng quan", icon: "chart" },
  { href: "/operator/stations", label: "Trạm sạc của tôi", icon: "building" },
  { href: "/operator/sessions", label: "Phiên sạc", icon: "bolt" },
  { href: "/operator/revenue", label: "Doanh thu", icon: "trending" },
  { href: "/operator/maintenance", label: "Bảo trì", icon: "wrench" },
];

export default function OperatorShell({ children, title, user }: { children: React.ReactNode; title?: string; user: any }) {
  const router = useRouter();
  const pathname = usePathname();
  const { theme, toggle } = useTheme();
  const [showMenu, setShowMenu] = useState(false);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" }).catch(() => {});
    localStorage.removeItem("user");
    router.push("/login");
  }

  return (
    <div className="min-h-screen pb-20 lg:pb-0 transition-colors" style={{ background: "var(--bg)" }}>
      {/* TOP BAR — Blue/Indigo for Operators */}
      <header
        className="sticky top-0 z-40 backdrop-blur-xl border-b transition-colors"
        style={{
          background: "color-mix(in srgb, var(--card-bg) 88%, transparent)",
          borderColor: "var(--border)"
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link href="/operator" className="flex items-center gap-3 group">
            <div className="relative">
              <div className="absolute inset-0 bg-indigo-500 rounded-xl blur-md opacity-40 group-hover:opacity-75 transition"></div>
              <div className="relative w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 via-blue-500 to-cyan-500 flex items-center justify-center text-white shadow-md group-hover:scale-105 transition">
                <BoltMark className="w-5 h-5" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <p className="font-bold tracking-tight font-display text-base text-indigo-600 dark:text-indigo-400">V-GREEN</p>
                <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/25">OPERATOR</span>
              </div>
              <p className="text-[10px] text-muted leading-none">Station Management Portal</p>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1 p-1 rounded-xl" style={{ background: "var(--surface-2)", border: "1px solid var(--border)" }}>
            {operatorNav.map(item => {
              const active = pathname === item.href || (item.href !== "/operator" && pathname.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition flex items-center gap-2 ${
                    active
                      ? "bg-indigo-500 text-white shadow-sm shadow-indigo-500/30"
                      : "text-slate-600 dark:text-slate-300 hover:text-indigo-600 hover:bg-slate-200/50 dark:hover:bg-slate-700/50"
                  }`}
                >
                  <Icon name={item.icon} className="w-4 h-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-2">
            <button
              onClick={toggle}
              className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              title="Chuyển chế độ sáng/tối"
            >
              <Icon name={theme === "light" ? "moon" : "sun"} className="w-5 h-5 text-indigo-500" />
            </button>

            {/* Profile Dropdown */}
            <div className="relative">
              <button
                onClick={() => setShowMenu(!showMenu)}
                className="w-10 h-10 rounded-full bg-gradient-to-br from-indigo-500 to-blue-600 flex items-center justify-center text-white font-bold text-sm shadow hover:scale-105 transition border-2 border-white dark:border-slate-800"
              >
                {user?.name?.[0]?.toUpperCase() || "O"}
              </button>

              {showMenu && (
                <>
                  <div className="fixed inset-0 z-20" onClick={() => setShowMenu(false)} />
                  <div
                    className="absolute top-full right-0 mt-2 w-64 z-30 rounded-2xl shadow-2xl overflow-hidden animate-fadeIn border"
                    style={{ background: "var(--card-bg)", borderColor: "var(--border)" }}
                  >
                    <div className="p-4 border-b" style={{ background: "var(--surface-2)", borderColor: "var(--border)" }}>
                      <p className="font-bold text-sm truncate">{user?.name || "Chủ trạm"}</p>
                      <p className="text-xs truncate text-muted">{user?.email}</p>
                      <div className="flex items-center gap-2 mt-2">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300">🏢 Chủ trạm</span>
                      </div>
                    </div>

                    <div className="py-1">
                      <Link href="/operator" onClick={() => setShowMenu(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-slate-100 dark:hover:bg-slate-800 transition">
                        <Icon name="chart" className="w-4 h-4 text-indigo-600" />
                        <span>Tổng quan</span>
                      </Link>
                      <Link href="/operator/stations" onClick={() => setShowMenu(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-slate-100 dark:hover:bg-slate-800 transition">
                        <Icon name="building" className="w-4 h-4 text-indigo-600" />
                        <span>Trạm sạc của tôi</span>
                      </Link>
                      <Link href="/profile" onClick={() => setShowMenu(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-slate-100 dark:hover:bg-slate-800 transition">
                        <Icon name="settings" className="w-4 h-4 text-indigo-600" />
                        <span>Cài đặt</span>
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
          <div className="md:hidden border-t px-4 py-2.5 flex items-center justify-between" style={{ borderColor: "var(--border)", background: "var(--surface-2)" }}>
            <h1 className="text-base font-bold tracking-tight">{title}</h1>
          </div>
        )}
      </header>

      {/* Main content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 animate-fadeIn">{children}</main>

      {/* Mobile Bottom Navigation */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-40 backdrop-blur-2xl border-t transition-colors shadow-lg"
        style={{ background: "color-mix(in srgb, var(--card-bg) 92%, transparent)", borderColor: "var(--border)" }}
      >
        <div className="grid grid-cols-5 max-w-md mx-auto h-16">
          {operatorNav.map(item => {
            const active = pathname === item.href || (item.href !== "/operator" && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative flex flex-col items-center justify-center transition-all ${
                  active ? "text-indigo-600 dark:text-indigo-400 font-semibold" : "text-slate-500 dark:text-slate-400"
                }`}
              >
                {active && (
                  <div className="absolute top-0 inset-x-4 h-0.5 bg-gradient-to-r from-indigo-400 to-blue-500 rounded-b-full"></div>
                )}
                <Icon name={item.icon} className={`w-5 h-5 transition-transform ${active ? "scale-110" : ""}`} />
                <span className="text-[10px] mt-1 truncate max-w-[60px]">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
