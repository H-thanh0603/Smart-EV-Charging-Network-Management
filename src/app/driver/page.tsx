"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import { Icon, BoltMark } from "@/components/ui/Icon";

export default function DriverDashboardPage() {
  const [data, setData] = useState<any>(null);
  const [suggested, setSuggested] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  async function loadAll() {
    try {
      const [w, s, v, sugg] = await Promise.all([
        fetch("/api/wallet").then((r) => r.json()),
        fetch("/api/sessions").then((r) => r.json()),
        fetch("/api/vehicles").then((r) => r.json()),
        fetch("/api/stations/suggest").then((r) => r.json()),
      ]);
      const completed = Array.isArray(s) ? s.filter((x: any) => x.status === "COMPLETED") : [];
      const active = Array.isArray(s) ? s.find((x: any) => x.status === "ACTIVE") : null;
      const totalEnergy = completed.reduce((sum: number, x: any) => sum + (x.energyKwh || 0), 0);
      const today = completed.filter(
        (x: any) => new Date(x.startTime).toDateString() === new Date().toDateString()
      );
      setData({
        wallet: w,
        sessions: completed,
        active,
        vehicles: Array.isArray(v) ? v : [],
        todayCount: today.length,
        totalEnergy,
      });
      setSuggested(Array.isArray(sugg) ? sugg : []);
    } catch {}
    setLoading(false);
  }

  useEffect(() => {
    loadAll();
    const interval = setInterval(loadAll, 15000);
    return () => clearInterval(interval);
  }, []);

  if (loading) {
    return (
      <AppShell title="Tổng quan Tài xế">
        <div className="max-w-5xl mx-auto py-16 text-center space-y-3">
          <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="text-sm text-muted">Đang tải trung tâm điều hành tài xế...</p>
        </div>
      </AppShell>
    );
  }

  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const greeting = (() => {
    const h = new Date().getHours();
    return h < 11 ? "Chào buổi sáng" : h < 14 ? "Chào buổi trưa" : h < 18 ? "Chào buổi chiều" : "Chào ca tối";
  })();

  return (
    <AppShell title="Trung tâm Tài xế Xanh SM">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header Greeting Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
              {greeting} • Xanh SM Electric Fleet
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold font-display tracking-tight">
              {user.name?.split(" (")[0] || "Tài xế VinFast"}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <span className="badge-purple text-xs font-bold">
              ⭐ {user.loyaltyTier || "BRONZE"} ({user.loyaltyPoints || 0} pts)
            </span>
            <span className="badge-emerald text-xs font-bold">
              ⚡ Fleet 15% Off
            </span>
          </div>
        </div>

        {/* ACTIVE CHARGING SESSION LIVE BANNER */}
        {data?.active && (
          <Link href={`/sessions/${data.active.id}`} className="block group">
            <div
              className="rounded-3xl p-6 text-white shadow-2xl relative overflow-hidden border-2 border-emerald-300 animate-pulse-glow"
              style={{
                background: "linear-gradient(135deg, #059669 0%, #0d9488 50%, #0891b2 100%)"
              }}
            >
              <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center text-white shadow-lg">
                    <BoltMark className="w-8 h-8 animate-pulse" />
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded bg-white/20 text-emerald-100">
                      Đang trong phiên sạc xe
                    </span>
                    <h3 className="text-xl font-bold font-display mt-1">
                      {data.active.slot?.station?.name || "Trụ sạc V-GREEN"}
                    </h3>
                    <p className="text-xs text-emerald-100/90 font-mono">
                      Trụ {data.active.slot?.slotNumber} • Bắt đầu lúc {new Date(data.active.startTime).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 self-end sm:self-auto">
                  <span className="text-xs font-bold bg-white text-emerald-800 px-4 py-2 rounded-xl shadow-lg group-hover:scale-105 transition">
                    Mở Telemetry Live →
                  </span>
                </div>
              </div>
            </div>
          </Link>
        )}

        {/* DRIVER WALLET & QUICK SCAN CARD */}
        <div
          className="rounded-3xl p-6 sm:p-7 text-white relative overflow-hidden shadow-xl"
          style={{
            background: "linear-gradient(135deg, #065f46 0%, #047857 40%, #0284c7 100%)"
          }}
        >
          <div className="relative z-10 space-y-4">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-xs text-emerald-100 uppercase tracking-wider font-semibold">Số dư Ví Tài xế</p>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="text-3xl sm:text-4xl font-black font-mono tracking-tight drop-shadow">
                    {(data?.wallet?.wallet?.balance || 0).toLocaleString("vi-VN")}
                  </span>
                  <span className="text-lg font-bold text-emerald-200">₫</span>
                </div>
              </div>
              <Icon name="wallet" className="w-8 h-8 text-emerald-200" />
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <Link
                href="/wallet"
                className="btn-secondary !bg-white/20 !text-white !border-white/30 backdrop-blur-md text-xs font-bold !py-2.5 justify-center hover:!bg-white/30 transition"
              >
                <Icon name="plus" className="w-3.5 h-3.5" />
                <span>Nạp tiền ví</span>
              </Link>
              <Link
                href="/scan"
                className="btn-secondary !bg-white !text-emerald-800 text-xs font-bold !py-2.5 justify-center shadow-lg hover:!bg-emerald-50 transition"
              >
                <Icon name="camera" className="w-4 h-4 text-emerald-700" />
                <span>Quét QR Trụ sạc</span>
              </Link>
            </div>
          </div>
        </div>

        {/* DRIVER KPI METRICS */}
        <div className="grid grid-cols-3 gap-3 sm:gap-4">
          <div className="card p-4 sm:p-5 text-center space-y-1">
            <Icon name="bolt" className="w-6 h-6 mx-auto text-emerald-600" />
            <p className="text-2xl sm:text-3xl font-black font-display text-emerald-600">
              {data?.todayCount || 0}
            </p>
            <p className="text-[11px] text-muted uppercase font-bold">Phiên sạc hôm nay</p>
          </div>

          <div className="card p-4 sm:p-5 text-center space-y-1">
            <Icon name="gauge" className="w-6 h-6 mx-auto text-cyan-600" />
            <p className="text-2xl sm:text-3xl font-black font-mono text-cyan-600">
              {(data?.totalEnergy || 0).toFixed(0)} <span className="text-xs font-normal">kWh</span>
            </p>
            <p className="text-[11px] text-muted uppercase font-bold">Tổng điện năng nạp</p>
          </div>

          <div className="card p-4 sm:p-5 text-center space-y-1">
            <Icon name="car" className="w-6 h-6 mx-auto text-emerald-600" />
            <p className="text-2xl sm:text-3xl font-black font-display text-emerald-600">
              {data?.vehicles?.length || 0}
            </p>
            <p className="text-[11px] text-muted uppercase font-bold">Xe trong đội Fleet</p>
          </div>
        </div>

        {/* SUGGESTED STATIONS FOR DRIVERS */}
        {suggested.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base font-display flex items-center gap-2">
                <Icon name="trending" className="w-5 h-5 text-emerald-600" />
                <span>Trạm sạc DC nhanh gợi ý gần nhất</span>
              </h3>
              <Link href="/stations" className="text-xs font-bold text-emerald-600 hover:underline">
                Xem tất cả →
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {suggested.slice(0, 4).map((s) => (
                <Link
                  key={s.id}
                  href={`/stations/${s.id}`}
                  className="card card-hover p-4 flex items-center justify-between gap-3 group"
                >
                  <div className="space-y-1">
                    <h4 className="font-bold text-sm font-display group-hover:text-emerald-600 transition truncate max-w-[220px]">
                      {s.name}
                    </h4>
                    <p className="text-xs text-muted flex items-center gap-2">
                      <span className="flex items-center gap-1">
                        <Icon name="mappin" className="w-3 h-3 text-emerald-600" />
                        {s.distance} km
                      </span>
                      <span>•</span>
                      <span className="font-bold text-emerald-600">Còn {s.available}/{s.total} trụ</span>
                    </p>
                  </div>

                  <span className="btn-secondary !py-1.5 !px-3 text-xs font-bold shrink-0">
                    Sạc ngay
                  </span>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* DRIVER VEHICLES PREVIEW */}
        <div className="card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-base font-display flex items-center gap-2">
              <Icon name="car" className="w-5 h-5 text-emerald-600" />
              <span>Phương tiện đang vận hành ({data?.vehicles?.length || 0})</span>
            </h3>
            <Link href="/driver/vehicles" className="text-xs font-bold text-emerald-600 hover:underline">
              Quản lý danh sách xe →
            </Link>
          </div>

          {data?.vehicles?.length === 0 ? (
            <div className="py-8 text-center text-muted space-y-2">
              <Icon name="car" className="w-10 h-10 mx-auto opacity-30" />
              <p className="font-bold text-sm">Chưa có phương tiện nào được liên kết</p>
              <Link href="/driver/vehicles" className="btn-primary text-xs font-bold inline-flex">
                + Thêm xe VinFast của bạn
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {data?.vehicles?.slice(0, 4).map((v: any) => (
                <div
                  key={v.id}
                  className="p-3.5 rounded-2xl border flex items-center justify-between gap-3"
                  style={{ background: "var(--surface-2)", borderColor: "var(--border)" }}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white font-bold shadow-sm">
                      <Icon name="car" className="w-6 h-6" />
                    </div>
                    <div>
                      <p className="font-bold text-sm">{v.brand} {v.model}</p>
                      <p className="text-xs font-mono font-bold text-emerald-600">{v.licensePlate}</p>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="badge-cyan text-[10px]">{v.connectorType}</span>
                    <p className="text-[10px] text-muted mt-1">{v.batteryKwh} kWh pin</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
