"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import { Icon, BoltMark } from "@/components/ui/Icon";
import { toast } from "@/components/ui/Toaster";

const LIMIT = 20;

export default function SessionsPage() {
  const router = useRouter();
  const [sessions, setSessions] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [stoppingId, setStoppingId] = useState<string | null>(null);
  const pageRef = useRef(1);

  async function load(p = 1, append = false) {
    try {
      const res = await fetch(`/api/sessions?page=${p}&limit=${LIMIT}`);
      const d = await res.json();
      setSessions((prev) => (append ? [...prev, ...d.items] : d.items || []));
      setTotal(d.total || 0);
      pageRef.current = p;
    } catch {}
    setLoading(false);
  }

  useEffect(() => {
    load(1);
    const t = setInterval(() => {
      if (pageRef.current === 1) load(1);
    }, 8000);
    return () => clearInterval(t);
  }, []);

  async function stop(id: string) {
    if (!confirm("Bạn có chắc chắn muốn dừng phiên sạc này và xuất hoá đơn?")) return;
    setStoppingId(id);
    try {
      const res = await fetch(`/api/sessions/${id}/stop`, { method: "POST" });
      const d = await res.json();
      if (!res.ok) {
        toast(d.error || "Không thể dừng phiên sạc", "error");
        setStoppingId(null);
        return;
      }
      toast(
        `Phiên sạc kết thúc! Nạp ${d.invoice?.energyKwh || 0} kWh • ${(d.invoice?.amount || 0).toLocaleString("vi-VN")} ₫`,
        "success"
      );
      router.push("/invoices");
    } catch {
      toast("Lỗi kết nối máy chủ", "error");
      setStoppingId(null);
    }
  }

  const fmt = (t: string) =>
    new Date(t).toLocaleString("vi-VN", {
      dateStyle: "short",
      timeStyle: "short",
    });

  const dur = (s: string, e?: string) => {
    const ms = (e ? new Date(e) : new Date()).getTime() - new Date(s).getTime();
    const m = Math.floor(ms / 60000);
    const h = Math.floor(m / 60);
    const min = m % 60;
    return `${h > 0 ? `${h}h ` : ""}${min} phút`;
  };

  const simulatedKwh = (s: any) => {
    const h = (Date.now() - new Date(s.startTime).getTime()) / 3600000;
    return (h * (s.slot?.powerKw || 60) * 0.9).toFixed(2);
  };

  const active = sessions.filter((s) => s.status === "ACTIVE");
  const completed = sessions.filter((s) => s.status !== "ACTIVE");

  return (
    <AppShell title="Phiên sạc xe điện">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header Title */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-extrabold font-display tracking-tight">Quản lý Phiên sạc</h2>
            <p className="text-xs sm:text-sm text-muted mt-0.5">
              Theo dõi tiến trình sạc trực tiếp theo chuẩn OCPP 1.6-J & lịch sử nạp điện
            </p>
          </div>
          <Link href="/stations" className="btn-primary text-xs font-bold">
            <Icon name="plus" className="w-3.5 h-3.5" />
            <span>Sạc ngay</span>
          </Link>
        </div>

        {/* ACTIVE LIVE SESSIONS HUD */}
        {active.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
              <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                Phiên sạc đang hoạt động ({active.length})
              </h3>
            </div>

            <div className="space-y-4">
              {active.map((s) => {
                const currentKwh = parseFloat(simulatedKwh(s));
                const estCost = Math.round(currentKwh * 3858);
                const power = s.slot?.powerKw || 60;
                const batteryProgress = Math.min(100, Math.round((currentKwh / 60) * 100));

                return (
                  <div
                    key={s.id}
                    className="card volt-line p-6 shadow-xl relative overflow-hidden border-2 border-emerald-500/40"
                    style={{
                      background: "linear-gradient(135deg, rgba(16,185,129,0.06) 0%, rgba(6,182,212,0.04) 100%)"
                    }}
                  >
                    {/* Header info */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-400 via-teal-500 to-cyan-600 flex items-center justify-center text-white shadow-lg">
                          <BoltMark className="w-6 h-6 animate-pulse" />
                        </div>
                        <div>
                          <h4 className="font-extrabold text-lg font-display">{s.slot?.station?.name}</h4>
                          <p className="text-xs text-muted flex items-center gap-1.5">
                            <span>Trụ {s.slot?.slotNumber}</span>
                            <span>•</span>
                            <span className="font-bold text-emerald-600 dark:text-emerald-400">{s.slot?.connectorType}</span>
                            <span>•</span>
                            <span className="font-mono">{power} kW</span>
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <Link
                          href={`/sessions/${s.id}`}
                          className="btn-secondary text-xs font-bold !py-1.5"
                        >
                          <span>Màn hình Telemetry</span>
                          <Icon name="arrowright" className="w-3 h-3" />
                        </Link>
                        <span className="badge-emerald text-xs animate-pulse">
                          ● Đang nạp điện
                        </span>
                      </div>
                    </div>

                    {/* Progress Bar & Realtime Metrics */}
                    <div className="space-y-2 mb-5">
                      <div className="flex justify-between text-xs font-semibold">
                        <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                          <Icon name="batterycharging" className="w-4 h-4" />
                          Tiến trình sạc xe: ~{batteryProgress}%
                        </span>
                        <span className="font-mono text-muted">Bắt đầu: {fmt(s.startTime)}</span>
                      </div>
                      <div className="h-3 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden p-0.5 border border-slate-300 dark:border-slate-700">
                        <div
                          className="h-full bg-gradient-to-r from-emerald-500 via-teal-400 to-cyan-400 rounded-full transition-all duration-500 shadow-sm"
                          style={{ width: `${Math.max(5, batteryProgress)}%` }}
                        ></div>
                      </div>
                    </div>

                    {/* Live Telemetry Numbers Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5 text-center">
                      <div className="p-3 rounded-xl border" style={{ background: "var(--card-bg)", borderColor: "var(--border)" }}>
                        <p className="text-[10px] uppercase font-bold text-muted tracking-wider">Năng lượng nạp</p>
                        <p className="text-xl font-black font-display text-emerald-600 dark:text-emerald-400 mt-0.5">
                          {currentKwh} <span className="text-xs">kWh</span>
                        </p>
                      </div>
                      <div className="p-3 rounded-xl border" style={{ background: "var(--card-bg)", borderColor: "var(--border)" }}>
                        <p className="text-[10px] uppercase font-bold text-muted tracking-wider">Thời gian sạc</p>
                        <p className="text-xl font-black font-display mt-0.5">{dur(s.startTime)}</p>
                      </div>
                      <div className="p-3 rounded-xl border" style={{ background: "var(--card-bg)", borderColor: "var(--border)" }}>
                        <p className="text-[10px] uppercase font-bold text-muted tracking-wider">Công suất trụ</p>
                        <p className="text-xl font-black font-mono mt-0.5 text-cyan-600">{power} kW</p>
                      </div>
                      <div className="p-3 rounded-xl border" style={{ background: "var(--card-bg)", borderColor: "var(--border)" }}>
                        <p className="text-[10px] uppercase font-bold text-muted tracking-wider">Chi phí tạm tính</p>
                        <p className="text-xl font-black font-mono mt-0.5 text-amber-600">
                          {estCost.toLocaleString("vi-VN")} ₫
                        </p>
                      </div>
                    </div>

                    {/* Emergency Stop Action Button */}
                    <button
                      onClick={() => stop(s.id)}
                      disabled={stoppingId === s.id}
                      className="btn-danger w-full !py-3 font-bold text-sm justify-center shadow-lg"
                    >
                      <Icon name="x" className="w-4 h-4" />
                      <span>{stoppingId === s.id ? "Đang ngắt kết nối..." : "Dừng phiên sạc & Xuất hoá đơn"}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* COMPLETED SESSIONS HISTORY */}
        <div className="space-y-4 pt-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold uppercase tracking-wider text-muted">
              Lịch sử các phiên sạc ({completed.length}/{total})
            </h3>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="skeleton h-28"></div>
              ))}
            </div>
          ) : completed.length === 0 && active.length === 0 ? (
            <div className="card p-12 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center mx-auto">
                <BoltMark className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <p className="font-bold text-base font-display">Chưa có phiên sạc nào</p>
                <p className="text-xs text-muted max-w-sm mx-auto">
                  Hãy ghé trạm sạc gần nhất hoặc đặt chỗ trước để bắt đầu trải nghiệm nạp năng lượng thông minh.
                </p>
              </div>
              <Link href="/stations" className="btn-primary text-xs font-bold inline-flex">
                <span>Tìm trạm sạc quanh đây</span>
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {completed.map((s) => (
                <div
                  key={s.id}
                  className="card card-hover p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-base font-display">{s.slot?.station?.name}</span>
                      <span className="badge-slate text-[10px]">Trụ {s.slot?.slotNumber}</span>
                      {s.invoice?.status === "PAID" ? (
                        <span className="badge-emerald text-[10px]">Đã thanh toán</span>
                      ) : (
                        <span className="badge-amber text-[10px]">Chờ thanh toán</span>
                      )}
                    </div>
                    <p className="text-xs text-muted flex items-center gap-2">
                      <span>Bắt đầu: {fmt(s.startTime)}</span>
                      <span>•</span>
                      <span>Thời lượng: {dur(s.startTime, s.endTime)}</span>
                    </p>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-6 pt-3 sm:pt-0 border-t sm:border-t-0" style={{ borderColor: "var(--border)" }}>
                    <div className="text-left sm:text-right">
                      <p className="text-xs text-muted">Điện năng nạp</p>
                      <p className="font-bold text-sm font-mono text-emerald-600 dark:text-emerald-400">
                        {s.energyKwh} kWh
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="text-xs text-muted">Thành tiền</p>
                      <p className="font-bold text-sm font-mono">
                        {(s.invoice?.amount || 0).toLocaleString("vi-VN")} ₫
                      </p>
                    </div>

                    {s.invoice?.id && (
                      <Link
                        href={`/invoices`}
                        className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-muted hover:text-emerald-600 transition"
                        title="Xem hoá đơn"
                      >
                        <Icon name="receipt" className="w-5 h-5" />
                      </Link>
                    )}
                  </div>
                </div>
              ))}

              {sessions.length < total && (
                <button
                  onClick={() => load(pageRef.current + 1, true)}
                  className="btn-secondary w-full text-xs font-bold !py-3 justify-center"
                >
                  <span>Tải thêm phiên sạc cũ</span>
                  <Icon name="chevrondown" className="w-4 h-4" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
