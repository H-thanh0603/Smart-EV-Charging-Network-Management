"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import { Icon, BoltMark } from "@/components/ui/Icon";

export default function SessionDetailPage() {
  const params = useParams();
  const router = useRouter();
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [stopping, setStopping] = useState(false);
  const [tick, setTick] = useState(0);

  async function load() {
    try {
      const res = await fetch(`/api/sessions/${params.id}`);
      if (!res.ok) {
        setError("Không tìm thấy phiên sạc này");
        setLoading(false);
        return;
      }
      const d = await res.json();
      setSession(d);
    } catch {
      setError("Không thể tải thông tin phiên sạc");
    }
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, [params.id]);

  useEffect(() => {
    if (!session || session.status !== "ACTIVE") return;
    const t = setInterval(() => {
      setTick((x) => x + 1);
      load();
    }, 4000);
    return () => clearInterval(t);
  }, [session?.status]);

  async function stopCharging() {
    if (!confirm("Bạn có chắc chắn muốn dừng sạc ngay lập tức? Hệ thống sẽ tạo hóa đơn và xuất phiếu thanh toán.")) return;
    setStopping(true);
    try {
      const res = await fetch(`/api/sessions/${params.id}/stop`, {
        method: "POST",
      });
      setStopping(false);
      if (res.ok) {
        const d = await res.json();
        if (d.invoiceId) router.push(`/invoices/${d.invoiceId}`);
        else router.push("/invoices");
      } else {
        const d = await res.json().catch(() => ({}));
        alert(d.error || "Không thể dừng phiên sạc");
      }
    } catch {
      setStopping(false);
      alert("Lỗi kết nối máy chủ");
    }
  }

  if (loading) {
    return (
      <AppShell title="Phiên sạc trực tiếp">
        <div className="max-w-4xl mx-auto py-16 text-center space-y-3">
          <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="text-sm text-muted">Đang kết nối telemetry trụ sạc...</p>
        </div>
      </AppShell>
    );
  }

  if (error || !session) {
    return (
      <AppShell title="Phiên sạc">
        <div className="max-w-md mx-auto py-16 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-rose-500/10 text-rose-500 flex items-center justify-center mx-auto">
            <Icon name="x" className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-bold font-display">{error || "Không tìm thấy phiên sạc"}</h2>
          <Link href="/sessions" className="btn-secondary text-xs">
            ← Quay lại danh sách phiên sạc
          </Link>
        </div>
      </AppShell>
    );
  }

  const start = new Date(session.startTime);
  const end = session.endTime ? new Date(session.endTime) : new Date();
  const durMs = end.getTime() - start.getTime();
  const durMin = Math.max(1, Math.floor(durMs / 60000));
  const hours = Math.floor(durMin / 60);
  const mins = durMin % 60;
  const power = session.slot?.powerKw || 60;
  // Ưu tiên số đo thật: energyKwh (chốt phiên) → liveEnergyKwh (OCPP MeterValues).
  // Chỉ khi trụ chưa gửi telemetry mới fallback ước tính — và phải gắn nhãn rõ.
  const measuredKwh = session.energyKwh ?? session.liveEnergyKwh ?? null;
  const isEstimate = measuredKwh == null;
  const energy = measuredKwh ?? (session.status === "ACTIVE" ? Math.min(60, (durMin / 60) * power * 0.9) : 0);
  const progress = Math.min(100, Math.round((energy / 60) * 100));
  const isActive = session.status === "ACTIVE";
  const estCost = Math.round(energy * 3858);

  return (
    <AppShell title={`Phiên sạc #${session.id.slice(-6).toUpperCase()}`}>
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Navigation Breadcrumb */}
        <div className="flex items-center justify-between">
          <Link
            href="/sessions"
            className="text-xs font-semibold text-muted hover:text-emerald-600 transition flex items-center gap-1.5"
          >
            <Icon name="arrowleft" className="w-3.5 h-3.5" />
            <span>Tất cả phiên sạc</span>
          </Link>
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono text-muted">ID: #{session.id.slice(-8).toUpperCase()}</span>
            {isActive && (
              <span className="badge-emerald text-xs animate-pulse">
                ● Telemetry Live
              </span>
            )}
          </div>
        </div>

        {/* HERO TELEMETRY COCKPIT */}
        <div
          className="rounded-3xl p-6 sm:p-8 text-white relative overflow-hidden shadow-2xl border border-emerald-400/20"
          style={{
            background: "linear-gradient(135deg, #064e3b 0%, #065f46 45%, #0e7490 100%)"
          }}
        >
          <div className="absolute top-0 right-0 w-80 h-80 bg-white/10 rounded-full blur-3xl pointer-events-none"></div>

          <div className="relative z-10 space-y-6">
            {/* Header info */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-200">
                  {session.slot?.station?.name}
                </span>
                <h1 className="text-2xl sm:text-3xl font-black font-display mt-0.5">
                  Trụ sạc {session.slot?.slotNumber} ({session.slot?.connectorType})
                </h1>
              </div>

              <div className="text-left sm:text-right">
                <p className="text-xs text-emerald-200 uppercase font-semibold">
                  Điện năng nạp được {isEstimate && isActive ? "(ước tính — trụ chưa gửi telemetry)" : "(số đo trụ)"}
                </p>
                <p className="text-4xl sm:text-5xl font-black font-mono tracking-tight text-white mt-0.5">
                  {energy.toFixed(2)} <span className="text-lg font-normal">kWh</span>
                </p>
              </div>
            </div>

            {/* Battery Progress Visualizer */}
            <div className="space-y-2">
              <div className="flex justify-between text-xs text-emerald-100 font-semibold">
                <span className="flex items-center gap-1.5">
                  <Icon name="batterycharging" className="w-4 h-4 text-emerald-300" />
                  {session.liveSocPercent != null ? `Mức pin (SoC thực từ trụ): ${Math.round(session.liveSocPercent)}%` : `Mức pin sạc ước tính: ${progress}%`}
                </span>
                <span className="font-mono">Chu kỳ pin 60 kWh</span>
              </div>
              <div className="h-4 bg-black/40 rounded-full overflow-hidden p-0.5 border border-white/20">
                <div
                  className="h-full bg-gradient-to-r from-emerald-300 via-teal-200 to-white rounded-full transition-all duration-700 shadow-md"
                  style={{ width: `${Math.max(6, progress)}%` }}
                ></div>
              </div>
            </div>

            {/* Telemetry Gauge Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-white/20 text-center">
              <div className="p-3 bg-black/20 backdrop-blur-md rounded-2xl border border-white/10">
                <p className="text-[10px] uppercase font-bold text-emerald-200 tracking-wider">Thời gian nạp</p>
                <p className="text-lg sm:text-xl font-bold font-display mt-1">
                  {hours}h {String(mins).padStart(2, "0")}m
                </p>
              </div>

              <div className="p-3 bg-black/20 backdrop-blur-md rounded-2xl border border-white/10">
                <p className="text-[10px] uppercase font-bold text-emerald-200 tracking-wider">Công suất trụ</p>
                <p className="text-lg sm:text-xl font-bold font-mono mt-1 text-cyan-200">
                  {power} kW
                </p>
              </div>

              <div className="p-3 bg-black/20 backdrop-blur-md rounded-2xl border border-white/10">
                <p className="text-[10px] uppercase font-bold text-emerald-200 tracking-wider">
                  {session.livePowerKw != null ? "Công suất hiện tại" : "Tốc độ trung bình"}
                </p>
                <p className="text-lg sm:text-xl font-bold font-mono mt-1 text-teal-200">
                  {session.livePowerKw != null ? session.livePowerKw.toFixed(1) : durMin > 0 ? ((energy * 60) / durMin).toFixed(1) : "0.0"} kW
                </p>
              </div>

              <div className="p-3 bg-black/20 backdrop-blur-md rounded-2xl border border-white/10">
                <p className="text-[10px] uppercase font-bold text-emerald-200 tracking-wider">Tạm tính cước (ước tính)</p>
                <p className="text-lg sm:text-xl font-bold font-mono mt-1 text-amber-300">
                  {estCost.toLocaleString("vi-VN")} ₫
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Station & Timing Info Split Cards */}
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="card p-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-2">
              <Icon name="plug" className="w-4 h-4 text-emerald-600" />
              <span>Thông tin phần cứng trụ sạc</span>
            </h3>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b" style={{ borderColor: "var(--border)" }}>
                <span className="text-muted">Trạm sạc:</span>
                <span className="font-bold">{session.slot?.station?.name}</span>
              </div>
              <div className="flex justify-between py-1 border-b" style={{ borderColor: "var(--border)" }}>
                <span className="text-muted">Mã số trụ:</span>
                <span className="font-bold font-mono">#{session.slot?.slotNumber}</span>
              </div>
              <div className="flex justify-between py-1 border-b" style={{ borderColor: "var(--border)" }}>
                <span className="text-muted">Chuẩn đầu cắm:</span>
                <span className="font-bold text-emerald-600">{session.slot?.connectorType}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-muted">Địa chỉ trạm:</span>
                <span className="font-medium text-right max-w-[200px] truncate">{session.slot?.station?.address}</span>
              </div>
            </div>
          </div>

          <div className="card p-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-2">
              <Icon name="clock" className="w-4 h-4 text-cyan-600" />
              <span>Dữ liệu thời gian & Đồng bộ</span>
            </h3>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b" style={{ borderColor: "var(--border)" }}>
                <span className="text-muted">Bắt đầu sạc:</span>
                <span className="font-mono font-medium">{start.toLocaleString("vi-VN")}</span>
              </div>
              <div className="flex justify-between py-1 border-b" style={{ borderColor: "var(--border)" }}>
                <span className="text-muted">Trạng thái kết thúc:</span>
                <span className="font-mono font-medium">
                  {session.endTime ? new Date(session.endTime).toLocaleString("vi-VN") : "Đang nạp trực tiếp"}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b" style={{ borderColor: "var(--border)" }}>
                <span className="text-muted">Thời lượng phiên:</span>
                <span className="font-bold text-emerald-600 font-mono">
                  {hours}h {String(mins).padStart(2, "0")}m
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-muted">Tần suất đồng bộ:</span>
                <span className="text-emerald-600 font-medium flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                  Tự động cập nhật mỗi 4 giây
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Emergency Stop Action Area */}
        {isActive && (
          <div className="card p-6 bg-rose-50/70 dark:bg-rose-950/20 border-2 border-rose-300 dark:border-rose-800 space-y-4">
            <div className="flex items-start gap-4">
              <div className="w-11 h-11 rounded-2xl bg-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <Icon name="warning" className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h4 className="font-bold text-base font-display text-rose-900 dark:text-rose-200">
                  Đang trong phiên sạc xe điện
                </h4>
                <p className="text-xs text-rose-700 dark:text-rose-300 leading-relaxed">
                  Khi xe đã đạt dung lượng pin mong muốn hoặc bạn cần khởi hành, hãy nhấn nút bên dưới. Trụ sạc sẽ ngắt kết nối an toàn và tự động thanh toán qua ví điện tử.
                </p>
              </div>
            </div>

            <button
              onClick={stopCharging}
              disabled={stopping}
              className="btn-danger w-full !py-3.5 font-bold text-sm justify-center shadow-xl"
            >
              <Icon name="x" className="w-4 h-4" />
              <span>{stopping ? "Đang ngắt sạc an toàn..." : "🛑 Dừng sạc xe & Xuất hoá đơn ngay"}</span>
            </button>
          </div>
        )}

        {/* Completed Invoice link */}
        {!isActive && session.invoice && (
          <div className="card p-6 bg-emerald-50/60 dark:bg-emerald-950/20 border-2 border-emerald-300 dark:border-emerald-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shadow-lg">
                <Icon name="receipt" className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs text-muted uppercase font-bold">Hoá đơn phiên sạc</p>
                <h4 className="font-bold text-lg font-display">
                  #{session.invoice.invoiceNo || session.invoice.id?.slice(-6).toUpperCase()}
                </h4>
                <p className="text-sm font-bold font-mono text-emerald-600 dark:text-emerald-400">
                  {(session.invoice.amount || 0).toLocaleString("vi-VN")} ₫
                </p>
              </div>
            </div>

            <Link href="/invoices" className="btn-primary text-xs font-bold !py-2.5">
              <span>Xem chi tiết hoá đơn</span>
              <Icon name="arrowright" className="w-3.5 h-3.5" />
            </Link>
          </div>
        )}
      </div>
    </AppShell>
  );
}
