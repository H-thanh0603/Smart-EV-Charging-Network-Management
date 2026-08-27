"use client";
import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { Icon } from "@/components/ui/Icon";

type RevenueData = {
  today: { revenue: number; sessions: number; energy: number };
  week: { revenue: number; sessions: number; energy: number };
  month: { revenue: number; sessions: number; energy: number };
  byStation: Array<{
    id: string;
    name: string;
    revenue: number;
    sessions: number;
    energy: number;
    uptime: number;
  }>;
  daily: Array<{ date: string; revenue: number; sessions: number }>;
};

const fmt = (n: number) => n.toLocaleString("vi-VN") + " ₫";

export default function OperatorRevenuePage() {
  const [data, setData] = useState<RevenueData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchRevenue();
  }, []);

  const fetchRevenue = async () => {
    try {
      const res = await fetch("/api/operator/revenue");
      const d = await res.json();
      setData(d);
    } catch { /* ignore */ }
    setLoading(false);
  };

  return (
    <AppShell title="Doanh thu">
      <div className="max-w-6xl mx-auto space-y-6">
        <h2 className="text-2xl font-extrabold font-display flex items-center gap-2">
          <Icon name="trending" className="w-6 h-6 text-emerald-500" />
          Doanh thu
        </h2>

        {loading ? (
          <div className="grid grid-cols-3 gap-4">
            {Array(3).fill(0).map((_, i) => (
              <div key={i} className="h-32 rounded-xl bg-gray-100 dark:bg-gray-800 animate-pulse" />
            ))}
          </div>
        ) : data ? (
          <>
            {/* Period cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-5 rounded-xl border border-emerald-200 dark:border-emerald-700 bg-emerald-50/50">
                <div className="text-sm text-emerald-700 font-medium">Hôm nay</div>
                <div className="text-3xl font-extrabold text-emerald-700 mt-1">{fmt(data.today.revenue)}</div>
                <div className="text-xs text-emerald-600 mt-1">{data.today.sessions} phiên • {data.today.energy.toFixed(1)} kWh</div>
              </div>
              <div className="p-5 rounded-xl border border-blue-200 dark:border-blue-700 bg-blue-50/50">
                <div className="text-sm text-blue-700 font-medium">Tuần này</div>
                <div className="text-3xl font-extrabold text-blue-700 mt-1">{fmt(data.week.revenue)}</div>
                <div className="text-xs text-blue-600 mt-1">{data.week.sessions} phiên • {data.week.energy.toFixed(1)} kWh</div>
              </div>
              <div className="p-5 rounded-xl border border-purple-200 dark:border-purple-700 bg-purple-50/50">
                <div className="text-sm text-purple-700 font-medium">Tháng này</div>
                <div className="text-3xl font-extrabold text-purple-700 mt-1">{fmt(data.month.revenue)}</div>
                <div className="text-xs text-purple-600 mt-1">{data.month.sessions} phiên • {data.month.energy.toFixed(1)} kWh</div>
              </div>
            </div>

            {/* Revenue by station */}
            <div className="rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
              <div className="p-4 border-b border-gray-200 dark:border-gray-700">
                <h3 className="font-bold">Doanh thu theo trạm</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 dark:bg-gray-800/50">
                      <th className="text-left p-3 font-medium text-muted">Trạm</th>
                      <th className="text-right p-3 font-medium text-muted">Doanh thu</th>
                      <th className="text-center p-3 font-medium text-muted">Phiên</th>
                      <th className="text-right p-3 font-medium text-muted">kWh</th>
                      <th className="text-center p-3 font-medium text-muted">Uptime</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.byStation.map((s) => (
                      <tr key={s.id} className="border-t border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/30">
                        <td className="p-3 font-medium">{s.name}</td>
                        <td className="p-3 text-right text-emerald-600 font-bold">{fmt(s.revenue)}</td>
                        <td className="p-3 text-center">{s.sessions}</td>
                        <td className="p-3 text-right">{s.energy.toFixed(1)}</td>
                        <td className="p-3 text-center">
                          <span className={`font-medium ${s.uptime >= 99.5 ? "text-emerald-600" : "text-amber-600"}`}>
                            {s.uptime}%
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Daily chart */}
            <div className="rounded-xl border border-gray-200 dark:border-gray-700 p-4">
              <h3 className="font-bold mb-3">Doanh thu 7 ngày gần nhất</h3>
              <div className="space-y-2">
                {data.daily.map((d) => {
                  const maxRev = Math.max(...data.daily.map((x) => x.revenue), 1);
                  const pct = (d.revenue / maxRev) * 100;
                  return (
                    <div key={d.date} className="flex items-center gap-3 text-xs">
                      <span className="w-20 text-muted shrink-0">{new Date(d.date).toLocaleDateString("vi-VN", { month: "short", day: "numeric" })}</span>
                      <div className="flex-1 h-5 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-indigo-500 rounded-full flex items-center justify-end pr-2"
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
