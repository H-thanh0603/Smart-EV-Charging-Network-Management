"use client";
import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { Icon } from "@/components/ui/Icon";

type SLAData = {
  overall: {
    avgUptime: number;
    totalStations: number;
    totalActiveSessions: number;
    totalTodayRevenue: number;
    totalOpenMaintenance: number;
    slaTargets: Record<string, { target: number; unit: string; warningThreshold: number; criticalThreshold: number }>;
  };
  stations: Array<{
    stationId: string;
    stationName: string;
    uptime: { value: number; status: string };
    mtbf: { value: number; unit: string };
    mttr: { value: number; unit: string };
    activeSessions: number;
    totalSlots: number;
    todayRevenue: number;
    todaySessions: number;
    maintenanceOpen: number;
  }>;
};

const STATUS_COLOR: Record<string, string> = {
  OK: "text-emerald-600",
  WARNING: "text-amber-600",
  CRITICAL: "text-red-600",
  VIOLATED: "text-red-700",
};

const STATUS_BG: Record<string, string> = {
  OK: "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200",
  WARNING: "bg-amber-50 dark:bg-amber-950/30 border-amber-200",
  CRITICAL: "bg-red-50 dark:bg-red-950/30 border-red-200",
  VIOLATED: "bg-red-50 dark:bg-red-950/30 border-red-300",
};

const fmt = (n: number) => n.toLocaleString("vi-VN") + " ₫";

export default function SLADashboardPage() {
  const [data, setData] = useState<SLAData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSLA();
    const interval = setInterval(fetchSLA, 30000);
    return () => clearInterval(interval);
  }, []);

  const fetchSLA = async () => {
    try {
      const res = await fetch("/api/admin/sla");
      const d = await res.json();
      setData(d);
    } catch { /* ignore */ }
    setLoading(false);
  };

  return (
    <AppShell title="SLA Dashboard">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-extrabold font-display flex items-center gap-2">
            <Icon name="gauge" className="w-6 h-6 text-cyan-500" />
            SLA Dashboard
          </h2>
          <div className="flex items-center gap-2 text-xs text-muted">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            Auto-refresh 30s
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {Array(8).fill(0).map((_, i) => (
              <div key={i} className="h-24 rounded-xl bg-gray-100 dark:bg-gray-800 animate-pulse" />
            ))}
          </div>
        ) : data ? (
          <>
            {/* Overall metrics */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              <div className={`p-4 rounded-xl border ${STATUS_BG[data.overall.avgUptime >= 99.5 ? "OK" : data.overall.avgUptime >= 99 ? "WARNING" : "CRITICAL"]}`}>
                <div className="text-xs text-muted">Uptime TB</div>
                <div className={`text-2xl font-bold ${STATUS_COLOR[data.overall.avgUptime >= 99.5 ? "OK" : data.overall.avgUptime >= 99 ? "WARNING" : "CRITICAL"]}`}>
                  {data.overall.avgUptime}%
                </div>
                <div className="text-xs text-muted">Target: 99.5%</div>
              </div>
              <div className="p-4 rounded-xl border border-gray-200 dark:border-gray-700">
                <div className="text-xs text-muted">Trạm sạc</div>
                <div className="text-2xl font-bold">{data.overall.totalStations}</div>
              </div>
              <div className="p-4 rounded-xl border border-gray-200 dark:border-gray-700">
                <div className="text-xs text-muted">Đang sạc</div>
                <div className="text-2xl font-bold text-cyan-600">{data.overall.totalActiveSessions}</div>
              </div>
              <div className="p-4 rounded-xl border border-gray-200 dark:border-gray-700">
                <div className="text-xs text-muted">Doanh thu hôm nay</div>
                <div className="text-2xl font-bold text-emerald-600">{fmt(data.overall.totalTodayRevenue)}</div>
              </div>
              <div className={`p-4 rounded-xl border ${data.overall.totalOpenMaintenance > 0 ? "border-orange-200 bg-orange-50" : "border-gray-200 dark:border-gray-700"}`}>
                <div className="text-xs text-muted">Sự cố đang mở</div>
                <div className={`text-2xl font-bold ${data.overall.totalOpenMaintenance > 0 ? "text-orange-600" : ""}`}>
                  {data.overall.totalOpenMaintenance}
                </div>
              </div>
            </div>

            {/* Station detail table */}
            <div className="rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
              <div className="p-4 border-b border-gray-200 dark:border-gray-700">
                <h3 className="font-bold">Chi tiết từng trạm</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 dark:bg-gray-800/50">
                      <th className="text-left p-3 font-medium text-muted">Trạm</th>
                      <th className="text-center p-3 font-medium text-muted">Uptime</th>
                      <th className="text-center p-3 font-medium text-muted">MTBF</th>
                      <th className="text-center p-3 font-medium text-muted">MTTR</th>
                      <th className="text-center p-3 font-medium text-muted">Đang sạc</th>
                      <th className="text-right p-3 font-medium text-muted">DT hôm nay</th>
                      <th className="text-center p-3 font-medium text-muted">Sự cố</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.stations.map((s) => (
                      <tr key={s.stationId} className="border-t border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/30">
                        <td className="p-3">
                          <div className="font-medium">{s.stationName}</div>
                          <div className="text-xs text-muted">{s.totalSlots} trụ</div>
                        </td>
                        <td className="p-3 text-center">
                          <span className={`font-bold ${STATUS_COLOR[s.uptime.status]}`}>
                            {s.uptime.value}%
                          </span>
                        </td>
                        <td className="p-3 text-center text-muted">
                          {Math.round(s.mtbf.value / 60)}h
                        </td>
                        <td className="p-3 text-center text-muted">
                          {Math.round(s.mttr.value)} phút
                        </td>
                        <td className="p-3 text-center">
                          <span className="text-cyan-600 font-medium">{s.activeSessions}</span>
                        </td>
                        <td className="p-3 text-right font-medium">{fmt(s.todayRevenue)}</td>
                        <td className="p-3 text-center">
                          {s.maintenanceOpen > 0 ? (
                            <span className="px-2 py-0.5 rounded-full text-xs bg-orange-100 text-orange-700">
                              {s.maintenanceOpen}
                            </span>
                          ) : (
                            <span className="text-muted">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        ) : (
          <div className="text-center py-12 text-muted">Không có dữ liệu</div>
        )}
      </div>
    </AppShell>
  );
}
