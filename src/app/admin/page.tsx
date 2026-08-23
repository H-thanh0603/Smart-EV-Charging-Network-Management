"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import { Icon, BoltMark } from "@/components/ui/Icon";

export default function AdminPage() {
  const router = useRouter();
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const user = localStorage.getItem("user");
    if (!user || JSON.parse(user).role !== "ADMIN") {
      router.push("/stations");
      return;
    }
    fetch("/api/admin/stats")
      .then((r) => r.json())
      .then((d) => {
        setStats(d);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const fmt = (t: string) =>
    new Date(t).toLocaleString("vi-VN", {
      dateStyle: "short",
      timeStyle: "short",
    });

  return (
    <AppShell title="Tổng quan Điều hành HQ">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header Title */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold font-display tracking-tight flex items-center gap-2.5">
              <span>Bảng Điều khiển Mạng lưới V-GREEN HQ</span>
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
            </h2>
            <p className="text-xs sm:text-sm text-muted mt-0.5">
              Giám sát tổng quan năng lượng, phụ tải trụ sạc và dòng tiền toàn hệ thống
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <Link href="/admin/live" className="btn-primary text-xs font-bold !bg-cyan-600 hover:!bg-cyan-700 shadow-md">
              <Icon name="radio" className="w-3.5 h-3.5 animate-pulse" />
              <span>Mở SSE Live Monitor</span>
            </Link>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            {Array(5)
              .fill(0)
              .map((_, i) => (
                <div key={i} className="skeleton h-32 rounded-2xl"></div>
              ))}
          </div>
        ) : (
          <>
            {/* 5 EXECUTIVE KPI TILES */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
              {[
                {
                  l: "Người dùng đăng ký",
                  v: stats?.totalUsers || 0,
                  i: "users",
                  c: "from-blue-500 to-cyan-500",
                  sub: "Tài khoản active",
                },
                {
                  l: "Trạm sạc phủ rộng",
                  v: stats?.totalStations || 0,
                  i: "building",
                  c: "from-emerald-500 to-teal-500",
                  sub: "Toàn quốc",
                },
                {
                  l: "Tổng trụ sạc DC/AC",
                  v: stats?.totalSlots || 0,
                  i: "plug",
                  c: "from-teal-600 to-cyan-700",
                  sub: "Cổng kết nối",
                },
                {
                  l: "Đang nạp sạc Live",
                  v: stats?.activeSessions || 0,
                  i: "bolt",
                  c: "from-amber-500 to-orange-500",
                  sub: "Đang tải điện",
                },
                {
                  l: "Tổng doanh thu cước",
                  v: (stats?.totalRevenue || 0).toLocaleString("vi-VN") + " ₫",
                  i: "bank",
                  c: "from-emerald-600 to-teal-800",
                  sub: "Đã quyết toán",
                },
              ].map((card) => (
                <div
                  key={card.l}
                  className="card volt-line p-5 space-y-2 border-2 shadow-sm hover:shadow-md transition-all"
                  style={{ borderColor: "var(--border)" }}
                >
                  <div className="flex items-center justify-between">
                    <div
                      className={`w-10 h-10 rounded-xl bg-gradient-to-br ${card.c} flex items-center justify-center text-white shadow-md`}
                    >
                      <Icon name={card.i} className="w-5 h-5" />
                    </div>
                    <span className="text-[10px] text-muted font-mono">{card.sub}</span>
                  </div>

                  <div>
                    <p className="text-[11px] uppercase font-bold text-muted tracking-wider truncate">
                      {card.l}
                    </p>
                    <p className="text-xl sm:text-2xl font-black font-mono tracking-tight truncate mt-0.5">
                      {card.v}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* OPERATIONAL NAVIGATION SHORTCUTS */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
              {[
                { href: "/admin/stations", icon: "building", label: "Quản lý trạm", desc: "Trạm & Trụ sạc" },
                { href: "/admin/live", icon: "radio", label: "Giám sát SSE", desc: "Realtime Telemetry" },
                { href: "/admin/tariffs", icon: "bolt", label: "Biểu giá điện", desc: "Khung giờ ToU" },
                { href: "/admin/maintenance", icon: "wrench", label: "Bảo trì & Ticket", desc: "Điều phối kỹ thuật" },
                { href: "/admin/revenue", icon: "trending", label: "Doanh thu", desc: "Báo cáo tài chính" },
                { href: "/admin/webhooks", icon: "link", label: "API & Webhook", desc: "Tích hợp đối tác" },
              ].map((item) => (
                <Link key={item.href} href={item.href}>
                  <div className="card card-hover p-4 cursor-pointer space-y-2 text-center h-full flex flex-col justify-center">
                    <div className="w-10 h-10 rounded-xl mx-auto flex items-center justify-center text-emerald-600 dark:text-emerald-400 bg-emerald-500/15 border border-emerald-500/20">
                      <Icon name={item.icon} className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="font-bold text-sm font-display">{item.label}</p>
                      <p className="text-[11px] text-muted mt-0.5">{item.desc}</p>
                    </div>
                  </div>
                </Link>
              ))}
            </div>

            {/* RECENT SESSIONS TABLE */}
            <div className="card p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold font-display">Phiên sạc diễn ra gần đây</h3>
                  <p className="text-xs text-muted">Dữ liệu ghi nhận từ máy chủ Central System WebSocket</p>
                </div>
                <Link href="/admin/revenue" className="text-xs font-bold text-emerald-600 hover:underline">
                  Xem báo cáo toàn diện →
                </Link>
              </div>

              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Khách hàng</th>
                      <th>Trạm sạc & Vị trí</th>
                      <th>Thời gian bắt đầu</th>
                      <th>Năng lượng nạp</th>
                      <th>Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats?.recentSessions?.map((s: any) => (
                      <tr key={s.id}>
                        <td className="font-bold text-slate-800 dark:text-slate-200">
                          {s.user?.name || "Khách hàng"}
                        </td>
                        <td className="text-xs font-medium">
                          {s.slot?.station?.name} • Trụ #{s.slot?.slotNumber}
                        </td>
                        <td className="text-xs text-muted font-mono">{fmt(s.startTime)}</td>
                        <td className="text-xs font-bold font-mono text-emerald-600 dark:text-emerald-400">
                          {(s.energyKwh || 0).toFixed(2)} kWh
                        </td>
                        <td>
                          <span
                            className={
                              s.status === "ACTIVE"
                                ? "badge-green text-[10px] animate-pulse"
                                : "badge-gray text-[10px]"
                            }
                          >
                            {s.status === "ACTIVE" ? "● Đang sạc" : "Hoàn tất"}
                          </span>
                        </td>
                      </tr>
                    ))}
                    {(!stats?.recentSessions || stats.recentSessions.length === 0) && (
                      <tr>
                        <td colSpan={5} className="text-center py-8 text-muted text-xs">
                          Chưa ghi nhận phiên sạc nào
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
