"use client";
import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { Icon } from "@/components/ui/Icon";

export default function DriverEarningsPage() {
  const [data, setData] = useState<any>(null);
  const [period, setPeriod] = useState<"week" | "month">("week");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch("/api/sessions")
      .then((r) => r.json())
      .then((d) => {
        const completed = Array.isArray(d) ? d.filter((s: any) => s.status === "COMPLETED") : [];
        const now = new Date();
        const days = period === "week" ? 7 : 30;
        const grouped: Record<string, { count: number; energy: number; cost: number }> = {};
        for (let i = days - 1; i >= 0; i--) {
          const dt = new Date(now.getTime() - i * 86400000);
          const key = `${dt.getDate()}/${dt.getMonth() + 1}`;
          grouped[key] = { count: 0, energy: 0, cost: 0 };
        }
        completed.forEach((s: any) => {
          const dt = new Date(s.startTime);
          const key = `${dt.getDate()}/${dt.getMonth() + 1}`;
          if (grouped[key]) {
            grouped[key].count++;
            grouped[key].energy += s.energyKwh || 0;
            grouped[key].cost += s.invoice?.amount || 0;
          }
        });
        const items = Object.entries(grouped).map(([k, v]) => ({ date: k, ...v }));
        const total = items.reduce(
          (s, x) => ({
            count: s.count + x.count,
            energy: s.energy + x.energy,
            cost: s.cost + x.cost,
          }),
          { count: 0, energy: 0, cost: 0 }
        );
        setData({ items, total });
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [period]);

  const max = data ? Math.max(...data.items.map((d: any) => d.energy), 1) : 1;

  return (
    <AppShell title="Thống kê chi phí & Ca chạy">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header Title & Period Filter */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold font-display tracking-tight flex items-center gap-2.5">
              <Icon name="trending" className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
              <span>Báo cáo Chi phí & Tiêu thụ Năng lượng</span>
            </h2>
            <p className="text-xs sm:text-sm text-muted mt-0.5">
              Theo dõi chi phí sạc xe theo từng ca chạy của tài xế Xanh SM
            </p>
          </div>

          <div className="flex p-1 rounded-xl border shadow-sm self-start sm:self-auto" style={{ background: "var(--card-bg)", borderColor: "var(--border)" }}>
            {[
              { k: "week", l: "7 Ngày gần nhất" },
              { k: "month", l: "30 Ngày qua" },
            ].map((p) => (
              <button
                key={p.k}
                onClick={() => setPeriod(p.k as any)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                  period === p.k
                    ? "bg-emerald-500 text-white shadow-sm shadow-emerald-500/30"
                    : "text-muted hover:text-emerald-600"
                }`}
              >
                {p.l}
              </button>
            ))}
          </div>
        </div>

        {loading || !data ? (
          <div className="space-y-4">
            <div className="skeleton h-32 rounded-2xl"></div>
            <div className="skeleton h-64 rounded-2xl"></div>
          </div>
        ) : (
          <>
            {/* KPI Metric Summary Tiles */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div
                className="card volt-line p-5 space-y-1 border-2"
                style={{
                  background: "linear-gradient(135deg, rgba(16,185,129,0.08) 0%, var(--card-bg) 100%)",
                  borderColor: "var(--border)"
                }}
              >
                <p className="text-[10px] text-emerald-700 dark:text-emerald-300 uppercase font-bold tracking-wider">
                  Tổng lượt sạc ca chạy
                </p>
                <p className="text-3xl font-black font-display text-emerald-600 dark:text-emerald-400">
                  {data.total.count} <span className="text-sm font-normal">lượt</span>
                </p>
                <p className="text-[11px] text-muted">Đều đặn nạp tại trạm V-GREEN</p>
              </div>

              <div
                className="card volt-line p-5 space-y-1 border-2"
                style={{
                  background: "linear-gradient(135deg, rgba(6,182,212,0.08) 0%, var(--card-bg) 100%)",
                  borderColor: "var(--border)"
                }}
              >
                <p className="text-[10px] text-cyan-700 dark:text-cyan-300 uppercase font-bold tracking-wider">
                  Tổng điện năng tiêu thụ
                </p>
                <p className="text-3xl font-black font-mono text-cyan-600 dark:text-cyan-400">
                  {data.total.energy.toFixed(1)} <span className="text-sm font-normal">kWh</span>
                </p>
                <p className="text-[11px] text-muted">Ước tính chạy được ~{(data.total.energy * 6.2).toFixed(0)} km</p>
              </div>

              <div
                className="card volt-line p-5 space-y-1 border-2"
                style={{
                  background: "linear-gradient(135deg, rgba(245,158,11,0.08) 0%, var(--card-bg) 100%)",
                  borderColor: "var(--border)"
                }}
              >
                <p className="text-[10px] text-amber-700 dark:text-amber-300 uppercase font-bold tracking-wider">
                  Tổng chi phí sạc
                </p>
                <p className="text-3xl font-black font-mono text-amber-600">
                  {data.total.cost.toLocaleString("vi-VN")} <span className="text-sm font-normal">₫</span>
                </p>
                <p className="text-[11px] text-muted">Đã áp chiết khấu Fleet 15%</p>
              </div>
            </div>

            {/* Daily Energy Consumption Progress Chart */}
            <div className="card p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-base font-display">Biểu đồ điện năng nạp theo ngày</h3>
                <span className="text-xs text-muted font-mono">{period === "week" ? "7 ngày qua" : "30 ngày qua"}</span>
              </div>

              <div className="space-y-4">
                {data.items
                  .filter((d: any) => d.count > 0)
                  .map((d: any) => {
                    const pct = Math.max(8, Math.round((d.energy / max) * 100));
                    return (
                      <div key={d.date} className="space-y-1.5">
                        <div className="flex justify-between items-center text-xs">
                          <span className="font-bold font-display">{d.date}</span>
                          <span className="font-mono text-muted">
                            <strong className="text-emerald-600 dark:text-emerald-400">{d.energy.toFixed(1)} kWh</strong> • {d.cost.toLocaleString("vi-VN")} ₫ • {d.count} lượt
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

                {data.items.filter((d: any) => d.count > 0).length === 0 && (
                  <div className="py-10 text-center text-muted text-xs">
                    Chưa có lượt sạc nào trong khoảng thời gian này
                  </div>
                )}
              </div>
            </div>

            {/* Smart Driver Tips */}
            <div className="p-5 rounded-2xl bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-950/30 dark:to-teal-950/20 border-2 border-emerald-300 dark:border-emerald-800 flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center text-xl shrink-0 shadow-md">
                💡
              </div>
              <div className="space-y-1">
                <h4 className="font-bold text-sm font-display text-emerald-950 dark:text-emerald-200">
                  Mẹo tối ưu cước sạc xe cho tài xế Xanh SM
                </h4>
                <p className="text-xs text-emerald-800 dark:text-emerald-300 leading-relaxed">
                  Sạc xe vào khung giờ thấp điểm (từ <strong>22:00 đêm đến 06:00 sáng</strong>) tại các trạm V-GREEN để hưởng mức giá điện rẻ hơn tới <strong>~25%</strong>. Kết hợp mã voucher <code className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 font-mono font-bold text-emerald-600">XANHSM20</code> để tối ưu tối đa chi phí ca chạy.
                </p>
              </div>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
