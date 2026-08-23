"use client";
import { useEffect, useRef, useState } from "react";
import AppShell from "@/components/AppShell";
import { Icon } from "@/components/ui/Icon";

type Slot = {
  id: string;
  status: string;
  connectorType: string;
  powerKw: number;
  slotNumber: string;
};

type LiveStation = {
  id: string;
  name: string;
  address: string;
  city: string;
  total: number;
  available: number;
  occupied: number;
  maintenance: number;
  occupancyRate: number;
  status: "FULL" | "BUSY" | "FREE";
  slots: Slot[];
  activeSessions: { slotNumber: string; elapsedMin: number; remainingMin: number }[];
};

const SLOT_STYLE: Record<string, string> = {
  AVAILABLE: "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800",
  OCCUPIED: "bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-800",
  CHARGING: "bg-cyan-100 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 border-cyan-300 dark:border-cyan-800 animate-pulse",
  MAINTENANCE: "bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-800",
};

const SLOT_LABEL: Record<string, string> = {
  AVAILABLE: "Trống",
  OCCUPIED: "Có xe",
  CHARGING: "Đang nạp",
  MAINTENANCE: "Bảo trì",
};

export default function AdminLivePage() {
  const [stations, setStations] = useState<LiveStation[]>([]);
  const [connected, setConnected] = useState(false);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);
  const esRef = useRef<EventSource | null>(null);

  useEffect(() => {
    const es = new EventSource("/api/stations/live/stream");
    esRef.current = es;

    es.onopen = () => setConnected(true);
    es.addEventListener("stations", (e) => {
      try {
        setStations(JSON.parse((e as MessageEvent).data));
        setLastUpdate(new Date());
        setConnected(true);
      } catch {}
    });
    es.onerror = () => {
      setConnected(false);
    };

    return () => es.close();
  }, []);

  const totals = stations.reduce(
    (acc, s) => {
      acc.total += s.total;
      acc.available += s.available;
      acc.occupied += s.occupied;
      acc.maintenance += s.maintenance;
      return acc;
    },
    { total: 0, available: 0, occupied: 0, maintenance: 0 }
  );

  return (
    <AppShell title="Giám sát Realtime SSE">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Top Header & Connection Status */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold font-display tracking-tight flex items-center gap-2.5">
              <Icon name="radio" className="w-6 h-6 text-cyan-600 dark:text-cyan-400 animate-pulse" />
              <span>Giám sát Mạng lưới Trực tiếp (SSE Stream)</span>
            </h2>
            <p className="text-xs sm:text-sm text-muted mt-0.5">
              Cập nhật tức thì trạng thái phần cứng, luồng nạp điện và phụ tải từng trụ sạc
            </p>
          </div>

          <div className="flex items-center gap-3 self-start sm:self-auto text-xs p-2 rounded-xl border" style={{ background: "var(--card-bg)", borderColor: "var(--border)" }}>
            <span className="flex items-center gap-1.5 font-bold">
              <span className={`w-2.5 h-2.5 rounded-full ${connected ? "bg-emerald-500 animate-pulse" : "bg-rose-500"}`} />
              <span className={connected ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600"}>
                {connected ? "Server-Sent Events: Connected" : "Mất kết nối stream"}
              </span>
            </span>
            {lastUpdate && (
              <span className="text-muted font-mono border-l pl-3" style={{ borderColor: "var(--border)" }}>
                Đồng bộ: {lastUpdate.toLocaleTimeString("vi-VN")}
              </span>
            )}
          </div>
        </div>

        {/* 4 Summary Live Metrics */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="card volt-line p-5 space-y-1 border-2" style={{ borderColor: "var(--border)" }}>
            <p className="text-[10px] uppercase font-bold text-muted tracking-wider">Tổng số trụ sạc</p>
            <p className="text-3xl font-black font-display">{totals.total}</p>
            <p className="text-[11px] text-muted">Toàn bộ trạm online</p>
          </div>

          <div className="card volt-line p-5 space-y-1 border-2 border-emerald-500/20" style={{ borderColor: "var(--border)" }}>
            <p className="text-[10px] uppercase font-bold text-emerald-600 dark:text-emerald-400 tracking-wider">Trụ sẵn sàng sạc</p>
            <p className="text-3xl font-black font-display text-emerald-600 dark:text-emerald-400">{totals.available}</p>
            <p className="text-[11px] text-muted">Sẵn sàng nhận xe</p>
          </div>

          <div className="card volt-line p-5 space-y-1 border-2 border-cyan-500/20" style={{ borderColor: "var(--border)" }}>
            <p className="text-[10px] uppercase font-bold text-cyan-600 dark:text-cyan-400 tracking-wider">Đang dùng / Sạc điện</p>
            <p className="text-3xl font-black font-display text-cyan-600 dark:text-cyan-400">{totals.occupied}</p>
            <p className="text-[11px] text-muted">Đang truyền năng lượng</p>
          </div>

          <div className="card volt-line p-5 space-y-1 border-2 border-rose-500/20" style={{ borderColor: "var(--border)" }}>
            <p className="text-[10px] uppercase font-bold text-rose-600 dark:text-rose-400 tracking-wider">Đang bảo trì kỹ thuật</p>
            <p className="text-3xl font-black font-display text-rose-600 dark:text-rose-400">{totals.maintenance}</p>
            <p className="text-[11px] text-muted">Đã tạo ticket xử lý</p>
          </div>
        </div>

        {/* LIVE STATIONS GRID */}
        {stations.length === 0 ? (
          <div className="card p-16 text-center space-y-3">
            <div className="w-12 h-12 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
            <p className="font-bold text-base font-display">Đang đồng bộ dữ liệu Realtime SSE...</p>
            <p className="text-xs text-muted">Vui lòng chờ máy chủ phát luồng sự kiện trạm sạc.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {stations.map((s) => (
              <div
                key={s.id}
                className="card volt-line p-6 space-y-4 border-2 shadow-sm hover:shadow-md transition-all"
                style={{ borderColor: "var(--border)" }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-extrabold text-base font-display">{s.name}</h3>
                    <p className="text-xs text-muted flex items-center gap-1 mt-0.5">
                      <Icon name="mappin" className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>{s.address}, {s.city}</span>
                    </p>
                  </div>

                  <span
                    className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                      s.status === "FREE"
                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300"
                        : s.status === "BUSY"
                        ? "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300 border border-amber-300"
                        : "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300 border border-rose-300"
                    }`}
                  >
                    {s.status === "FREE" ? "● Còn chỗ" : s.status === "BUSY" ? "● Đông" : "● Hết chỗ"} • {s.occupancyRate}% tải
                  </span>
                </div>

                {/* Sockets Slot Status Grid */}
                <div className="space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted">Trạng thái các cổng sạc</p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {s.slots.map((sl) => (
                      <div
                        key={sl.id}
                        className={`p-2 rounded-xl border text-xs font-mono font-bold transition flex flex-col justify-between ${
                          SLOT_STYLE[sl.status] || "bg-slate-100 text-slate-600 border-slate-300"
                        }`}
                        title={`${sl.connectorType} • ${sl.powerKw}kW`}
                      >
                        <div className="flex justify-between items-center">
                          <span>#{sl.slotNumber}</span>
                          <span className="text-[10px] font-normal">{sl.powerKw}kW</span>
                        </div>
                        <span className="text-[10px] font-bold mt-1 uppercase">
                          {SLOT_LABEL[sl.status] || sl.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Active Charging Sessions with Live Timer */}
                {s.activeSessions.length > 0 && (
                  <div className="p-3.5 rounded-xl border space-y-2 text-xs" style={{ background: "var(--surface-2)", borderColor: "var(--border)" }}>
                    <p className="font-bold text-[11px] text-cyan-600 dark:text-cyan-400 flex items-center gap-1.5">
                      <Icon name="bolt" className="w-3.5 h-3.5" />
                      <span>Xe đang nạp điện trực tiếp:</span>
                    </p>
                    <div className="space-y-1.5">
                      {s.activeSessions.map((a, idx) => (
                        <div key={idx} className="flex justify-between items-center font-mono">
                          <span>Trụ #{a.slotNumber} đã nạp {a.elapsedMin} phút</span>
                          <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                            dự kiến ~{a.remainingMin} phút nữa đầy
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
