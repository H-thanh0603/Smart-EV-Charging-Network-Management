"use client";
import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { Icon } from "@/components/ui/Icon";

type OperatorStats = {
  totalStations: number;
  activeStations: number;
  totalSlots: number;
  activeSessions: number;
  todayRevenue: number;
  todaySessions: number;
  monthRevenue: number;
  monthSessions: number;
  openTickets: number;
  avgUptime: number;
};

const fmt = (n: number) => n.toLocaleString("vi-VN") + " ₫";

export default function OperatorDashboardPage() {
  const [stats, setStats] = useState<OperatorStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    const u = localStorage.getItem("user");
    if (u) setUser(JSON.parse(u));
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      const res = await fetch("/api/operator/stats");
      const data = await res.json();
      setStats(data);
    } catch { /* ignore */ }
    setLoading(false);
  };

  return (
    <AppShell title="Tổng quan Chủ trạm">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Welcome */}
        <div className="p-6 rounded-2xl bg-gradient-to-r from-indigo-500 via-blue-500 to-cyan-500 text-white">
          <h2 className="text-2xl font-extrabold font-display">
            Xin chào, {user?.name || "Chủ trạm"} 👋
          </h2>
          <p className="text-sm text-white/80 mt-1">
            Quản lý trạm sạc và theo doanh thu của bạn
          </p>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {Array(8).fill(0).map((_, i) => (
              <div key={i} className="h-24 rounded-xl bg-gray-100 dark:bg-gray-800 animate-pulse" />
            ))}
          </div>
        ) : stats ? (
          <>
            {/* Quick stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl border border-gray-200 dark:border-gray-700">
                <div className="text-xs text-muted">Trạm của tôi</div>
                <div className="text-2xl font-bold">{stats.totalStations}</div>
                <div className="text-xs text-emerald-600 mt-1">{stats.activeStations} đang hoạt động</div>
              </div>
              <div className="p-4 rounded-xl border border-gray-200 dark:border-gray-700">
                <div className="text-xs text-muted">Tổng trụ sạc</div>
                <div className="text-2xl font-bold">{stats.totalSlots}</div>
              </div>
              <div className="p-4 rounded-xl border border-gray-200 dark:border-gray-700">
                <div className="text-xs text-muted">Đang sạc</div>
                <div className="text-2xl font-bold text-cyan-600">{stats.activeSessions}</div>
              </div>
              <div className="p-4 rounded-xl border border-gray-200 dark:border-gray-700">
                <div className="text-xs text-muted">Uptime TB</div>
                <div className={`text-2xl font-bold ${stats.avgUptime >= 99.5 ? "text-emerald-600" : stats.avgUptime >= 99 ? "text-amber-600" : "text-red-600"}`}>
                  {stats.avgUptime}%
                </div>
              </div>
            </div>

            {/* Revenue */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-5 rounded-xl border border-emerald-200 dark:border-emerald-700 bg-emerald-50/50 dark:bg-emerald-950/20">
                <div className="flex items-center gap-2 mb-2">
                  <Icon name="trending" className="w-5 h-5 text-emerald-600" />
                  <span className="text-sm font-medium text-emerald-700">Doanh thu hôm nay</span>
                </div>
                <div className="text-3xl font-extrabold text-emerald-700">{fmt(stats.todayRevenue)}</div>
                <div className="text-xs text-emerald-600 mt-1">{stats.todaySessions} phiên sạc</div>
              </div>
              <div className="p-5 rounded-xl border border-blue-200 dark:border-blue-700 bg-blue-50/50 dark:bg-blue-950/20">
                <div className="flex items-center gap-2 mb-2">
                  <Icon name="chart" className="w-5 h-5 text-blue-600" />
                  <span className="text-sm font-medium text-blue-700">Doanh thu tháng này</span>
                </div>
                <div className="text-3xl font-extrabold text-blue-700">{fmt(stats.monthRevenue)}</div>
                <div className="text-xs text-blue-600 mt-1">{stats.monthSessions} phiên sạc</div>
              </div>
            </div>

            {/* Alerts */}
            {stats.openTickets > 0 && (
              <div className="p-4 rounded-xl border border-orange-200 bg-orange-50 dark:bg-orange-950/20 flex items-center gap-3">
                <Icon name="wrench" className="w-5 h-5 text-orange-600" />
                <div>
                  <p className="text-sm font-medium text-orange-700">{stats.openTickets} phiếu bảo trì đang mở</p>
                  <p className="text-xs text-orange-600">Cần xử lý sự cố tại trạm</p>
                </div>
              </div>
            )}

            {/* Quick actions */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <a href="/operator/stations" className="p-4 rounded-xl border border-gray-200 dark:border-gray-700 hover:border-indigo-400 transition text-center">
                <Icon name="building" className="w-6 h-6 mx-auto mb-2 text-indigo-500" />
                <span className="text-sm font-medium">Quản lý trạm</span>
              </a>
              <a href="/operator/sessions" className="p-4 rounded-xl border border-gray-200 dark:border-gray-700 hover:border-indigo-400 transition text-center">
                <Icon name="bolt" className="w-6 h-6 mx-auto mb-2 text-cyan-500" />
                <span className="text-sm font-medium">Phiên sạc</span>
              </a>
              <a href="/operator/revenue" className="p-4 rounded-xl border border-gray-200 dark:border-gray-700 hover:border-indigo-400 transition text-center">
                <Icon name="trending" className="w-6 h-6 mx-auto mb-2 text-emerald-500" />
                <span className="text-sm font-medium">Doanh thu</span>
              </a>
              <a href="/operator/maintenance" className="p-4 rounded-xl border border-gray-200 dark:border-gray-700 hover:border-indigo-400 transition text-center">
                <Icon name="wrench" className="w-6 h-6 mx-auto mb-2 text-amber-500" />
                <span className="text-sm font-medium">Bảo trì</span>
              </a>
            </div>
          </>
        ) : (
          <div className="text-center py-12 text-muted">Không có dữ liệu</div>
        )}
      </div>
    </AppShell>
  );
}
