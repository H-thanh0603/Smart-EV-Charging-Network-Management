"use client";
import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { Icon } from "@/components/ui/Icon";

type Ticket = {
  id: string;
  title: string;
  description: string;
  status: string;
  priority: string;
  stationName: string;
  slotNumber?: string;
  assignedTo?: string;
  createdAt: string;
  resolvedAt?: string;
};

const STATUS_LABEL: Record<string, string> = {
  OPEN: "Mở",
  IN_PROGRESS: "Đang xử lý",
  WAITING_PARTS: "Chờ linh kiện",
  RESOLVED: "Đã sửa",
  CLOSED: "Đã đóng",
};

const STATUS_COLOR: Record<string, string> = {
  OPEN: "bg-red-100 text-red-700",
  IN_PROGRESS: "bg-blue-100 text-blue-700",
  WAITING_PARTS: "bg-amber-100 text-amber-700",
  RESOLVED: "bg-emerald-100 text-emerald-700",
  CLOSED: "bg-gray-100 text-gray-500",
};

const PRIORITY_COLOR: Record<string, string> = {
  CRITICAL: "text-red-600",
  HIGH: "text-orange-600",
  MEDIUM: "text-amber-600",
  LOW: "text-gray-600",
};

export default function OperatorMaintenancePage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchTickets();
  }, []);

  const fetchTickets = async () => {
    try {
      const res = await fetch("/api/operator/maintenance");
      const data = await res.json();
      setTickets(data.tickets || []);
    } catch { /* ignore */ }
    setLoading(false);
  };

  const openCount = tickets.filter((t) => ["OPEN", "IN_PROGRESS", "WAITING_PARTS"].includes(t.status)).length;
  const criticalCount = tickets.filter((t) => t.priority === "CRITICAL" && t.status !== "CLOSED" && t.status !== "RESOLVED").length;

  return (
    <AppShell title="Bảo trì">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-extrabold font-display flex items-center gap-2">
            <Icon name="wrench" className="w-6 h-6 text-amber-500" />
            Bảo trì
          </h2>
        </div>

        {/* Summary */}
        <div className="grid grid-cols-3 gap-3">
          <div className="p-3 rounded-xl border border-gray-200 dark:border-gray-700">
            <div className="text-xs text-muted">Đang mở</div>
            <div className="text-2xl font-bold text-amber-600">{openCount}</div>
          </div>
          <div className="p-3 rounded-xl border border-gray-200 dark:border-gray-700">
            <div className="text-xs text-muted">Nghiêm trọng</div>
            <div className="text-2xl font-bold text-red-600">{criticalCount}</div>
          </div>
          <div className="p-3 rounded-xl border border-gray-200 dark:border-gray-700">
            <div className="text-xs text-muted">Tổng cộng</div>
            <div className="text-2xl font-bold">{tickets.length}</div>
          </div>
        </div>

        {/* Ticket list */}
        {loading ? (
          <div className="space-y-3">
            {Array(3).fill(0).map((_, i) => (
              <div key={i} className="h-24 rounded-xl bg-gray-100 dark:bg-gray-800 animate-pulse" />
            ))}
          </div>
        ) : tickets.length === 0 ? (
          <div className="text-center py-12 text-muted">
            <Icon name="wrench" className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p>Không có phiếu bảo trì nào</p>
          </div>
        ) : (
          <div className="space-y-3">
            {tickets.map((t) => (
              <div
                key={t.id}
                className={`p-4 rounded-xl border transition ${
                  t.priority === "CRITICAL" && t.status !== "CLOSED"
                    ? "border-red-300 bg-red-50/50 dark:bg-red-950/20"
                    : "border-gray-200 dark:border-gray-700"
                }`}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm">{t.title}</span>
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLOR[t.status] || ""}`}>
                        {STATUS_LABEL[t.status] || t.status}
                      </span>
                      <span className={`text-xs font-medium ${PRIORITY_COLOR[t.priority] || ""}`}>
                        {t.priority}
                      </span>
                    </div>
                    <p className="text-sm text-muted mt-1">{t.description}</p>
                    <div className="text-xs text-muted mt-2 flex items-center gap-3">
                      <span className="flex items-center gap-1">
                        <Icon name="building" className="w-3 h-3" />
                        {t.stationName}
                      </span>
                      {t.slotNumber && <span>• {t.slotNumber}</span>}
                      {t.assignedTo && <span>• {t.assignedTo}</span>}
                      <span>• {new Date(t.createdAt).toLocaleDateString("vi-VN")}</span>
                    </div>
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
