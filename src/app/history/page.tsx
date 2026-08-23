"use client";
import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { Icon } from "@/components/ui/Icon";

export default function HistoryPage() {
  const [data, setData] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/sessions/stats")
      .then((r) => r.json())
      .then((d) => {
        setData(d.data || []);
        setStats({ totalEnergy: d.totalEnergy || 0, totalSessions: d.totalSessions || 0 });
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const maxEnergy = Math.max(...data.map((d) => d.energy), 1);
  const totalCost = data.reduce((s, d) => s + (d.cost || 0), 0);

  return (
    <AppShell title="Thống kê tiêu thụ điện">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header Title */}
        <div>
          <h2 className="text-2xl font-extrabold font-display tracking-tight flex items-center gap-2.5">
            <Icon name="chart" className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
            <span>Tổng quan Năng lượng & Tiêu thụ</span>
          </h2>
          <p className="text-xs sm:text-sm text-muted mt-0.5">
            Báo cáo chi tiết số kWh đã nạp, tổng chi phí và lịch sử tiêu thụ theo từng tháng
          </p>
        </div>

        {loading ? (
          <div className="skeleton h-48 rounded-2xl"></div>
        ) : (
          <>
            {/* KPI Metric Tiles */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div
                className="card volt-line p-5 space-y-2 border-2"
                style={{
                  background: "linear-gradient(135deg, rgba(16,185,129,0.08) 0%, var(--card-bg) 100%)",
                  borderColor: "var(--border)"
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-emerald-700 dark:text-emerald-300 uppercase font-bold tracking-wider">
                    Tổng điện năng nạp
                  </span>
                  <span className="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-600 flex items-center justify-center font-bold">
                    ⚡
                  </span>
                </div>
                <p className="text-3xl font-black font-mono text-emerald-600 dark:text-emerald-400">
                  {stats?.totalEnergy?.toFixed(1)} <span className="text-sm font-normal">kWh</span>
                </p>
                <p className="text-[11px] text-muted">Toàn bộ phiên sạc hoàn thành</p>
              </div>

              <div
                className="card volt-line p-5 space-y-2 border-2"
                style={{
                  background: "linear-gradient(135deg, rgba(6,182,212,0.08) 0%, var(--card-bg) 100%)",
                  borderColor: "var(--border)"
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-cyan-700 dark:text-cyan-300 uppercase font-bold tracking-wider">
                    Tổng số phiên sạc
                  </span>
                  <span className="w-8 h-8 rounded-lg bg-cyan-500/15 text-cyan-600 flex items-center justify-center font-bold">
                    📊
                  </span>
                </div>
                <p className="text-3xl font-black font-display text-cyan-600 dark:text-cyan-400">
                  {stats?.totalSessions} <span className="text-sm font-normal">phiên</span>
                </p>
                <p className="text-[11px] text-muted">Tỉ lệ thành công 100%</p>
              </div>

              <div
                className="card volt-line p-5 space-y-2 border-2"
                style={{
                  background: "linear-gradient(135deg, rgba(245,158,11,0.08) 0%, var(--card-bg) 100%)",
                  borderColor: "var(--border)"
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-amber-700 dark:text-amber-300 uppercase font-bold tracking-wider">
                    Tổng chi phí sạc
                  </span>
                  <span className="w-8 h-8 rounded-lg bg-amber-500/15 text-amber-600 flex items-center justify-center font-bold">
                    💰
                  </span>
                </div>
                <p className="text-3xl font-black font-mono text-amber-600 dark:text-amber-400">
                  {totalCost.toLocaleString("vi-VN")} <span className="text-sm font-normal">₫</span>
                </p>
                <p className="text-[11px] text-muted">Đã bao gồm chiết khấu voucher</p>
              </div>
            </div>

            {/* Monthly Consumption Visualizer */}
            <div className="card p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-base font-display">Biểu đồ tiêu thụ điện theo tháng</h3>
                <span className="text-xs text-muted font-mono">12 tháng gần nhất</span>
              </div>

              {data.length === 0 ? (
                <div className="py-12 text-center text-muted text-xs">Chưa có dữ liệu lịch sử phiên sạc</div>
              ) : (
                <div className="space-y-4">
                  {data.map((d) => {
                    const pct = Math.max(8, Math.round((d.energy / maxEnergy) * 100));
                    return (
                      <div key={d.month} className="space-y-1.5">
                        <div className="flex justify-between items-center text-xs">
                          <span className="font-bold font-display">{d.month}</span>
                          <span className="font-mono text-muted">
                            <strong className="text-emerald-600 dark:text-emerald-400">{d.energy.toFixed(1)} kWh</strong> • {d.cost.toLocaleString("vi-VN")} ₫ • {d.count} phiên
                          </span>
                        </div>
                        <div className="h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden p-0.5 border" style={{ borderColor: "var(--border)" }}>
                          <div
                            className="h-full bg-gradient-to-r from-emerald-500 via-teal-400 to-cyan-500 rounded-full transition-all duration-500 shadow-sm"
                            style={{ width: `${pct}%` }}
                          ></div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
