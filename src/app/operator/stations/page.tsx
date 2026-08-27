"use client";
import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { Icon } from "@/components/ui/Icon";

type Station = {
  id: string;
  name: string;
  address: string;
  city: string;
  status: string;
  totalSlots: number;
  availableSlots: number;
  activeSessions: number;
  todayRevenue: number;
  uptime: number;
  lat: number;
  lng: number;
};

const STATUS_LABEL: Record<string, string> = {
  ACTIVE: "Hoạt động",
  MAINTENANCE: "Bảo trì",
  INACTIVE: "Ngừng hoạt động",
};

const STATUS_COLOR: Record<string, string> = {
  ACTIVE: "bg-emerald-100 text-emerald-700",
  MAINTENANCE: "bg-amber-100 text-amber-700",
  INACTIVE: "bg-gray-100 text-gray-500",
};

const fmt = (n: number) => n.toLocaleString("vi-VN") + " ₫";

export default function OperatorStationsPage() {
  const [stations, setStations] = useState<Station[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStations();
  }, []);

  const fetchStations = async () => {
    try {
      const res = await fetch("/api/operator/stations");
      const data = await res.json();
      setStations(data.stations || []);
    } catch { /* ignore */ }
    setLoading(false);
  };

  const totalRevenue = stations.reduce((s, st) => s + st.todayRevenue, 0);
  const totalActiveSessions = stations.reduce((s, st) => s + st.activeSessions, 0);

  return (
    <AppShell title="Trạm sạc của tôi">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-extrabold font-display flex items-center gap-2">
            <Icon name="building" className="w-6 h-6 text-indigo-500" />
            Trạm sạc của tôi
          </h2>
          <div className="text-sm text-muted">
            {stations.length} trạm • {totalActiveSessions} đang sạc
          </div>
        </div>

        {/* Summary */}
        <div className="grid grid-cols-3 gap-3">
          <div className="p-3 rounded-xl border border-gray-200 dark:border-gray-700">
            <div className="text-xs text-muted">Tổng trạm</div>
            <div className="text-2xl font-bold">{stations.length}</div>
          </div>
          <div className="p-3 rounded-xl border border-gray-200 dark:border-gray-700">
            <div className="text-xs text-muted">Đang sạc</div>
            <div className="text-2xl font-bold text-cyan-600">{totalActiveSessions}</div>
          </div>
          <div className="p-3 rounded-xl border border-emerald-200 dark:border-emerald-700 bg-emerald-50/50">
            <div className="text-xs text-muted">DT hôm nay</div>
            <div className="text-2xl font-bold text-emerald-600">{fmt(totalRevenue)}</div>
          </div>
        </div>

        {/* Station list */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {Array(4).fill(0).map((_, i) => (
              <div key={i} className="h-40 rounded-xl bg-gray-100 dark:bg-gray-800 animate-pulse" />
            ))}
          </div>
        ) : stations.length === 0 ? (
          <div className="text-center py-12 text-muted">
            <Icon name="building" className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p>Bạn chưa có trạm sạc nào</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {stations.map((s) => (
              <div
                key={s.id}
                className="p-4 rounded-xl border border-gray-200 dark:border-gray-700 hover:border-indigo-400 transition"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-bold">{s.name}</h3>
                    <p className="text-sm text-muted flex items-center gap-1">
                      <Icon name="mappin" className="w-3 h-3" />
                      {s.address}, {s.city}
                    </p>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLOR[s.status] || ""}`}>
                    {STATUS_LABEL[s.status] || s.status}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div className="p-2 rounded-lg bg-gray-50 dark:bg-gray-800/50">
                    <div className="text-lg font-bold">{s.totalSlots}</div>
                    <div className="text-[10px] text-muted">Trụ</div>
                  </div>
                  <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/30">
                    <div className="text-lg font-bold text-emerald-600">{s.availableSlots}</div>
                    <div className="text-[10px] text-muted">Trống</div>
                  </div>
                  <div className="p-2 rounded-lg bg-cyan-50 dark:bg-cyan-950/30">
                    <div className="text-lg font-bold text-cyan-600">{s.activeSessions}</div>
                    <div className="text-[10px] text-muted">Đang sạc</div>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between text-xs text-muted">
                  <span>Uptime: <span className={`font-medium ${s.uptime >= 99.5 ? "text-emerald-600" : "text-amber-600"}`}>{s.uptime}%</span></span>
                  <span>DT: <span className="font-medium text-emerald-600">{fmt(s.todayRevenue)}</span></span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
