"use client";
import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { Icon } from "@/components/ui/Icon";

type RevenueData = {
  dateRange: { start: string; end: string };
  summary: {
    totalRevenue: number;
    byOperator: number;
    byPlatform: number;
    byFleet: number;
    operatorSharePct: number;
    platformSharePct: number;
    fleetSharePct: number;
    totalSessions: number;
    totalEnergyKwh: number;
  };
  operators: Array<{
    id: string;
    name: string;
    revenue: number;
    sessions: number;
    commission: number;
  }>;
  dailyBreakdown: Array<{
    date: string;
    revenue: number;
    sessions: number;
  }>;
};

const fmt = (n: number) => n.toLocaleString("vi-VN") + " ₫";
const fmtKwh = (n: number) => n.toFixed(1) + " kWh";

export default function RevenueReportPage() {
  const [data, setData] = useState<RevenueData | null>(null);
  const [loading, setLoading] = useState(true);
  const [days, setDays] = useState(30);

  useEffect(() => {
    fetchReport();
  }, [days]);

  const fetchReport = async () => {
    setLoading(true);
    const end = new Date().toISOString();
    const start = new Date(Date.now() - days * 86400000).toISOString();
    const res = await fetch(`/api/admin/revenue/report?start=${start}&end=${end}`);
    const d = await res.json();
    setData(d);
    setLoading(false);
  };

  return (
    <AppShell title="Báo cáo Doanh thu">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-extrabold font-display flex items-center gap-2">
            <Icon name="chart" className="w-6 h-6 text-emerald-500" />
            Báo cáo Doanh thu
          </h2>
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="input-field text-sm"
          >
            <option value={7}>7 ngày</option>
            <option value={30}>30 ngày</option>
            <option value={90}>90 ngày</option>
          </select>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {Array(4).fill(0).map((_, i) => (
              <div key={i} className="h-28 rounded-xl bg-gray-100 dark:bg-gray-800 animate-pulse" />
            ))}
          </div>
        ) : data ? (
          <>
            {/* Summary cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl border border-gray-200 dark:border-gray-700">
                <div className="text-xs text-muted">Tổng doanh thu</div>
                <div className="text-2xl font-bold text-emerald-600">{fmt(data.summary.totalRevenue)}</div>
                <div className="text-xs text-muted mt-1">{data.summary.totalSessions} phiên • {fmtKwh(data.summary.totalEnergyKwh)}</div>
              </div>
              <div className="p-4 rounded-xl border border-blue-200 dark:border-blue-700 bg-blue-50/50">
                <div className="text-xs text-muted">Chủ trạm ({data.summary.operatorSharePct}%)</div>
                <div className="text-2xl font-bold text-blue-600">{fmt(data.summary.byOperator)}</div>
              </div>
              <div className="p-4 rounded-xl border border-purple-200 dark:border-purple-700 bg-purple-50/50">
                <div className="text-xs text-muted">Nền tảng ({data.summary.platformSharePct}%)</div>
                <div className="text-2xl font-bold text-purple-600">{fmt(data.summary.byPlatform)}</div>
              </div>
              <div className="p-4 rounded-xl border border-cyan-200 dark:border-cyan-700 bg-cyan-50/50">
                <div className="text-xs text-muted">Đội xe ({data.summary.fleetSharePct}%)</div>
                <div className="text-2xl font-bold text-cyan-600">{fmt(data.summary.byFleet)}</div>
              </div>
            </div>

            {/* Pie chart visual (CSS only) */}
            <div className="p-4 rounded-xl border border-gray-200 dark:border-gray-700">
              <h3 className="font-bold mb-3">Phân bổ doanh thu</h3>
              <div className="flex h-8 rounded-full overflow-hidden">
                <div
                  className="bg-blue-500 flex items-center justify-center text-xs text-white font-medium"
                  style={{ width: `${data.summary.operatorSharePct}%` }}
                >
                  {data.summary.operatorSharePct}%
                </div>
                <div
                  className="bg-purple-500 flex items-center justify-center text-xs text-white font-medium"
                  style={{ width: `${data.summary.platformSharePct}%` }}
                >
                  {data.summary.platformSharePct}%
                </div>
                <div
                  className="bg-cyan-500 flex items-center justify-center text-xs text-white font-medium"
                  style={{ width: `${data.summary.fleetSharePct}%` }}
                >
                  {data.summary.fleetSharePct}%
                </div>
              </div>
              <div className="flex items-center gap-4 mt-3 text-xs">
                <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-blue-500" /> Chủ trạm</span>
                <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-purple-500" /> Nền tảng</span>
                <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-cyan-500" /> Đội xe</span>
              </div>
            </div>

            {/* Operator breakdown */}
            <div className="rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
              <div className="p-4 border-b border-gray-200 dark:border-gray-700">
                <h3 className="font-bold">Doanh thu theo chủ trạm</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 dark:bg-gray-800/50">
                      <th className="text-left p-3 font-medium text-muted">Chủ trạm</th>
                      <th className="text-right p-3 font-medium text-muted">Doanh thu</th>
                      <th className="text-center p-3 font-medium text-muted">Phiên</th>
                      <th className="text-right p-3 font-medium text-muted">Hoa hồng</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.operators.map((op) => (
                      <tr key={op.id} className="border-t border-gray-100 dark:border-gray-800">
                        <td className="p-3 font-medium">{op.name}</td>
                        <td className="p-3 text-right">{fmt(op.revenue)}</td>
                        <td className="p-3 text-center">{op.sessions}</td>
                        <td className="p-3 text-right text-blue-600">{fmt(op.commission)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Daily chart (text-based) */}
            <div className="rounded-xl border border-gray-200 dark:border-gray-700 p-4">
              <h3 className="font-bold mb-3">Doanh thu theo ngày</h3>
              <div className="space-y-2">
                {data.dailyBreakdown.map((d) => {
                  const maxRev = Math.max(...data.dailyBreakdown.map((x) => x.revenue), 1);
                  const pct = (d.revenue / maxRev) * 100;
                  return (
                    <div key={d.date} className="flex items-center gap-3 text-xs">
                      <span className="w-20 text-muted shrink-0">{new Date(d.date).toLocaleDateString("vi-VN", { month: "short", day: "numeric" })}</span>
                      <div className="flex-1 h-5 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 rounded-full flex items-center justify-end pr-2"
                          style={{ width: `${Math.max(pct, 5)}%` }}
                        >
                          {d.revenue > 0 && <span className="text-white font-medium">{fmt(d.revenue)}</span>}
                        </div>
                      </div>
                      <span className="w-12 text-right text-muted">{d.sessions}</span>
                    </div>
                  );
                })}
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
