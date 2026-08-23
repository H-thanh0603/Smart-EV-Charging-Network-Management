"use client";
import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { useTheme } from "@/components/ui/useTheme";
import { Icon, BoltMark } from "@/components/ui/Icon";

const techNav = [
  { href: "/technician", label: "Tổng quan điều phối", icon: "chart" },
  { href: "/admin/maintenance", label: "Phiếu bảo trì (Tickets)", icon: "wrench" },
  { href: "/stations", label: "Kiểm tra trạm sạc", icon: "building" },
  { href: "/notifications", label: "Cảnh báo & Sự cố", icon: "bell" },
];

export default function TechnicianShell({ children, title, user }: { children: React.ReactNode; title?: string; user: any }) {
  const router = useRouter();
  const pathname = usePathname();
  const { theme, toggle } = useTheme();
  const [openTickets, setOpenTickets] = useState(0);
  const [showMenu, setShowMenu] = useState(false);

  useEffect(() => {
    fetch("/api/maintenance")
      .then(r => r.json()).then(d => {
        if (Array.isArray(d)) {
          setOpenTickets(d.filter((t: any) => t.assignedToId === user?.id && (t.status === "OPEN" || t.status === "IN_PROGRESS")).length);
        }
      }).catch(() => {});
  }, [user?.id]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" }).catch(() => {});
    localStorage.removeItem("user");
    router.push("/login");
  }

  return (
    <div className="min-h-screen pb-20 lg:pb-10 transition-colors" style={{ background: "var(--bg)" }}>
      {/* TOP BAR - High Visibility Operations Amber */}
      <header
        className="sticky top-0 z-40 backdrop-blur-xl border-b transition-colors"
        style={{
          background: "color-mix(in srgb, var(--card-bg) 88%, transparent)",
          borderColor: "var(--border)"
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link href="/technician" className="flex items-center gap-3 group">
            <div className="relative">
              <div className="absolute inset-0 bg-amber-500 rounded-xl blur-md opacity-40 group-hover:opacity-75 transition"></div>
              <div className="relative w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 via-orange-500 to-red-500 flex items-center justify-center text-white shadow-md group-hover:scale-105 transition">
                <BoltMark className="w-5 h-5" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <p className="font-bold tracking-tight font-display text-base text-amber-600 dark:text-amber-400">V-GREEN TECH</p>
                <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25">OPS</span>
              </div>
              <p className="text-[10px] text-muted leading-none">Field Engineering Hub</p>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1 p-1 rounded-xl" style={{ background: "var(--surface-2)", border: "1px solid var(--border)" }}>
            {techNav.map(item => {
              const active = pathname === item.href || (item.href !== "/technician" && pathname.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition flex items-center gap-2 ${
                    active
                      ? "bg-amber-500 text-white shadow-sm shadow-amber-500/30"
                      : "text-slate-600 dark:text-slate-300 hover:text-amber-600 hover:bg-slate-200/50 dark:hover:bg-slate-700/50"
                  }`}
                >
                  <Icon name={item.icon} className="w-4 h-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Action Chips */}
          <div className="flex items-center gap-2">
            {openTickets > 0 && (
              <Link
                href="/admin/maintenance"
                className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold bg-amber-500 text-white animate-pulse shadow-md shadow-amber-500/30"
              >
                <Icon name="wrench" className="w-3.5 h-3.5" />
                <span>{openTickets} ticket chờ</span>
              </Link>
            )}

            <button
              onClick={toggle}
              className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              title="Chuyển chế độ sáng/tối"
            >
              <Icon name={theme === "light" ? "moon" : "sun"} className="w-5 h-5 text-amber-500" />
            </button>

            {/* Profile Dropdown */}
            <div className="relative">
              <button
                onClick={() => setShowMenu(!showMenu)}
                className="w-10 h-10 rounded-full bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-white font-bold text-sm shadow hover:scale-105 transition border-2 border-white dark:border-slate-800"
              >
                {user?.name?.[0]?.toUpperCase() || "T"}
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
                      <p className="font-bold text-sm truncate">{user?.name || "Kỹ thuật viên"}</p>
                      <p className="text-xs truncate text-muted">{user?.email}</p>
                      <div className="flex items-center gap-2 mt-2">
                        <span className="badge-amber text-[10px]">🔧 Kỹ thuật viên</span>
                      </div>
                    </div>

                    <div className="py-1">
                      <Link href="/profile" onClick={() => setShowMenu(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-slate-100 dark:hover:bg-slate-800 transition">
                        <Icon name="settings" className="w-4 h-4 text-amber-600" />
                        <span>Hồ sơ kỹ thuật</span>
                      </Link>
                      <Link href="/admin/maintenance" onClick={() => setShowMenu(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-slate-100 dark:hover:bg-slate-800 transition">
                        <Icon name="wrench" className="w-4 h-4 text-amber-600" />
                        <span>Danh sách phiếu sự cố</span>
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
        style={{
          background: "color-mix(in srgb, var(--card-bg) 92%, transparent)",
          borderColor: "var(--border)"
        }}
      >
        <div className="grid grid-cols-4 max-w-md mx-auto h-16">
          {techNav.map(item => {
            const active = pathname === item.href || (item.href !== "/technician" && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative flex flex-col items-center justify-center transition-all ${
                  active ? "text-amber-600 dark:text-amber-400 font-semibold" : "text-slate-500 dark:text-slate-400"
                }`}
              >
                {active && (
                  <div className="absolute top-0 inset-x-4 h-0.5 bg-gradient-to-r from-amber-400 to-orange-500 rounded-b-full"></div>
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