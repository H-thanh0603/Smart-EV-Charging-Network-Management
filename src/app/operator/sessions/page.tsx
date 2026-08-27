"use client";
import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { Icon } from "@/components/ui/Icon";

type Session = {
  id: string;
  stationName: string;
  slotNumber: string;
  userName: string;
  vehiclePlate: string;
  status: string;
  startTime: string;
  endTime?: string;
  energyKwh: number;
  amount: number;
  durationMin: number;
};

const STATUS_LABEL: Record<string, string> = {
  ACTIVE: "Đang sạc",
  COMPLETED: "Hoàn thành",
  FAILED: "Thất bại",
  EXPIRED: "Hết hạn",
};

const STATUS_COLOR: Record<string, string> = {
  ACTIVE: "bg-cyan-100 text-cyan-700",
  COMPLETED: "bg-emerald-100 text-emerald-700",
  FAILED: "bg-red-100 text-red-700",
  EXPIRED: "bg-gray-100 text-gray-500",
};

const fmt = (n: number) => n.toLocaleString("vi-VN") + " ₫";

export default function OperatorSessionsPage() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("ACTIVE");

  useEffect(() => {
    fetchSessions();
  }, [filter]);

  const fetchSessions = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/operator/sessions?status=${filter}`);
      const data = await res.json();
      setSessions(data.sessions || []);
    } catch { /* ignore */ }
    setLoading(false);
  };

  const activeSessions = sessions.filter((s) => s.status === "ACTIVE");
  const totalRevenue = sessions.reduce((s, ses) => s + ses.amount, 0);
  const totalEnergy = sessions.reduce((s, ses) => s + ses.energyKwh, 0);

  return (
    <AppShell title="Phiên sạc">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-extrabold font-display flex items-center gap-2">
            <Icon name="bolt" className="w-6 h-6 text-cyan-500" />
            Phiên sạc
          </h2>
          <div className="flex items-center gap-2">
            {["ACTIVE", "COMPLETED", "ALL"].map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                  filter === f
                    ? "bg-indigo-500 text-white"
                    : "bg-gray-100 dark:bg-gray-800 text-muted hover:text-foreground"
                }`}
              >
                {f === "ACTIVE" ? "Đang sạc" : f === "COMPLETED" ? "Hoàn thành" : "Tất cả"}
              </button>
            ))}
          </div>
        </div>

        {/* Summary */}
        <div className="grid grid-cols-3 gap-3">
          <div className="p-3 rounded-xl border border-cyan-200 dark:border-cyan-700 bg-cyan-50/50">
            <div className="text-xs text-muted">Đang sạc</div>
            <div className="text-2xl font-bold text-cyan-600">{activeSessions.length}</div>
          </div>
          <div className="p-3 rounded-xl border border-gray-200 dark:border-gray-700">
            <div className="text-xs text-muted">Tổng kWh</div>
            <div className="text-2xl font-bold">{totalEnergy.toFixed(1)}</div>
          </div>
          <div className="p-3 rounded-xl border border-emerald-200 dark:border-emerald-700 bg-emerald-50/50">
            <div className="text-xs text-muted">Tổng DT</div>
            <div className="text-2xl font-bold text-emerald-600">{fmt(totalRevenue)}</div>
          </div>
        </div>

        {/* Session list */}
        {loading ? (
          <div className="space-y-3">
            {Array(5).fill(0).map((_, i) => (
              <div key={i} className="h-20 rounded-xl bg-gray-100 dark:bg-gray-800 animate-pulse" />
            ))}
          </div>
        ) : sessions.length === 0 ? (
          <div className="text-center py-12 text-muted">
            <Icon name="bolt" className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p>Không có phiên sạc nào</p>
          </div>
        ) : (
          <div className="space-y-3">
            {sessions.map((s) => (
              <div
                key={s.id}
                className={`p-4 rounded-xl border transition ${
                  s.status === "ACTIVE"
                    ? "border-cyan-200 dark:border-cyan-700 bg-cyan-50/30"
                    : "border-gray-200 dark:border-gray-700"
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                      s.status === "ACTIVE" ? "bg-cyan-100 text-cyan-600" : "bg-gray-100 text-gray-500"
                    }`}>
                      <Icon name="bolt" className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm">{s.stationName}</span>
                        <span className="text-xs text-muted">• {s.slotNumber}</span>
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLOR[s.status]}`}>
                          {STATUS_LABEL[s.status]}
                        </span>
                      </div>
                      <div className="text-xs text-muted mt-0.5">
                        {s.userName} • {s.vehiclePlate} • {new Date(s.startTime).toLocaleString("vi-VN")}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-sm">{fmt(s.amount)}</div>
                    <div className="text-xs text-muted">{s.energyKwh.toFixed(1)} kWh • {s.durationMin} phút</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
