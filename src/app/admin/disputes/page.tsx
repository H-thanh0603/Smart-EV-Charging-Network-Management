"use client";
import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { Icon } from "@/components/ui/Icon";

type Dispute = {
  id: string;
  userId: string;
  sessionId?: string;
  invoiceId?: string;
  category: string;
  description: string;
  status: string;
  resolution?: string;
  refundAmount?: number;
  compensationPoints?: number;
  createdAt: string;
  sla: { response: number; resolution: number };
  violation: { violated: boolean; hoursElapsed: number; slaHours: number };
};

const CATEGORY_LABEL: Record<string, string> = {
  PAYMENT_ERROR: "Lỗi thanh toán",
  CHARGING_ERROR: "Lỗi sạc",
  STATION_OFFLINE: "Trạm offline",
  VOUCHER_ISSUE: "Vấn đề voucher",
  EQUIPMENT_FAULT: "Hỏng thiết bị",
  DUPLICATE_INVOICE: "Hóa đơn trùng",
  OTHER: "Khác",
};

const CATEGORY_ICON: Record<string, string> = {
  PAYMENT_ERROR: "wallet",
  CHARGING_ERROR: "bolt",
  STATION_OFFLINE: "radio",
  VOUCHER_ISSUE: "ticket",
  EQUIPMENT_FAULT: "wrench",
  DUPLICATE_INVOICE: "receipt",
  OTHER: "message",
};

const STATUS_LABEL: Record<string, string> = {
  OPEN: "Mở",
  UNDER_REVIEW: "Đang xem xét",
  EVIDENCE_COLLECTION: "Thu thập bằng chứng",
  RESOLUTION: "Đang xử lý",
  ESCALATED: "Chuyển cấp",
  REFUNDED: "Đã hoàn tiền",
  COMPENSATED: "Đã bồi thường",
  REJECTED: "Từ chối",
  CLOSED: "Đã đóng",
};

const STATUS_COLOR: Record<string, string> = {
  OPEN: "bg-red-100 text-red-700",
  UNDER_REVIEW: "bg-yellow-100 text-yellow-700",
  EVIDENCE_COLLECTION: "bg-blue-100 text-blue-700",
  RESOLUTION: "bg-purple-100 text-purple-700",
  ESCALATED: "bg-orange-100 text-orange-700",
  REFUNDED: "bg-emerald-100 text-emerald-700",
  COMPENSATED: "bg-emerald-100 text-emerald-700",
  REJECTED: "bg-gray-100 text-gray-700",
  CLOSED: "bg-gray-100 text-gray-500",
};

const fmt = (n: number) => n.toLocaleString("vi-VN") + " ₫";

export default function DisputesPage() {
  const [disputes, setDisputes] = useState<Dispute[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("");
  const [selected, setSelected] = useState<Dispute | null>(null);

  useEffect(() => {
    fetchDisputes();
  }, [filter]);

  const fetchDisputes = async () => {
    setLoading(true);
    const url = filter ? `/api/admin/disputes?status=${filter}` : "/api/admin/disputes";
    const res = await fetch(url);
    const data = await res.json();
    setDisputes(data.disputes || []);
    setLoading(false);
  };

  const updateStatus = async (id: string, status: string, resolution?: string) => {
    await fetch("/api/admin/disputes", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status, resolution }),
    });
    fetchDisputes();
    setSelected(null);
  };

  const openCount = disputes.filter((d) => ["OPEN", "UNDER_REVIEW", "EVIDENCE_COLLECTION"].includes(d.status)).length;
  const violationCount = disputes.filter((d) => d.violation?.violated).length;

  return (
    <AppShell title="Quản lý Khiếu nại">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-extrabold font-display flex items-center gap-2">
            <Icon name="message" className="w-6 h-6 text-amber-500" />
            Quản lý Khiếu nại
          </h2>
        </div>

        {/* Summary */}
        <div className="grid grid-cols-3 gap-3">
          <div className="p-3 rounded-xl border border-gray-200 dark:border-gray-700">
            <div className="text-xs text-muted">Đang mở</div>
            <div className="text-2xl font-bold text-red-600">{openCount}</div>
          </div>
          <div className="p-3 rounded-xl border border-gray-200 dark:border-gray-700">
            <div className="text-xs text-muted">Vi phạm SLA</div>
            <div className="text-2xl font-bold text-orange-600">{violationCount}</div>
          </div>
          <div className="p-3 rounded-xl border border-gray-200 dark:border-gray-700">
            <div className="text-xs text-muted">Tổng cộng</div>
            <div className="text-2xl font-bold">{disputes.length}</div>
          </div>
        </div>

        {/* Filter */}
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="input-field text-sm w-full md:w-auto"
        >
          <option value="">Tất cả trạng thái</option>
          {Object.entries(STATUS_LABEL).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>

        {/* Dispute list */}
        {loading ? (
          <div className="space-y-3">
            {Array(3).fill(0).map((_, i) => (
              <div key={i} className="h-24 rounded-xl bg-gray-100 dark:bg-gray-800 animate-pulse" />
            ))}
          </div>
        ) : disputes.length === 0 ? (
          <div className="text-center py-12 text-muted">
            <Icon name="message" className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p>Không có khiếu nại nào</p>
          </div>
        ) : (
          <div className="space-y-3">
            {disputes.map((d) => (
              <div
                key={d.id}
                onClick={() => setSelected(d)}
                className={`p-4 rounded-xl border cursor-pointer transition-all hover:border-emerald-400 ${
                  d.violation?.violated ? "border-orange-300 bg-orange-50/50" : "border-gray-200 dark:border-gray-700"
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-3">
                    <Icon name={CATEGORY_ICON[d.category] || "message"} className="w-5 h-5 text-muted mt-0.5" />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm">{d.id}</span>
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLOR[d.status] || ""}`}>
                          {STATUS_LABEL[d.status] || d.status}
                        </span>
                        {d.violation?.violated && (
                          <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700">
                            SLA vi phạm ({d.violation.hoursElapsed}h)
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-muted mt-1 line-clamp-1">{d.description}</p>
                    </div>
                  </div>
                  <span className="text-xs text-muted whitespace-nowrap">
                    {new Date(d.createdAt).toLocaleDateString("vi-VN")}
                  </span>
                </div>
                {(d.refundAmount || d.compensationPoints) && (
                  <div className="mt-2 flex items-center gap-4 text-xs">
                    {d.refundAmount && <span className="text-emerald-600">Hoàn tiền: {fmt(d.refundAmount)}</span>}
                    {d.compensationPoints && <span className="text-blue-600">Điểm: +{d.compensationPoints}</span>}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Detail modal */}
        {selected && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setSelected(null)}>
            <div className="bg-white dark:bg-gray-900 rounded-2xl max-w-lg w-full p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-lg">{selected.id}</h3>
                <button onClick={() => setSelected(null)} className="text-muted hover:text-foreground">
                  <Icon name="x" className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-2 text-sm">
                <div><span className="text-muted">Loại:</span> {CATEGORY_LABEL[selected.category]}</div>
                <div><span className="text-muted">Mô tả:</span> {selected.description}</div>
                <div><span className="text-muted">Trạng thái:</span> {STATUS_LABEL[selected.status]}</div>
                <div><span className="text-muted">Tạo:</span> {new Date(selected.createdAt).toLocaleString("vi-VN")}</div>
                <div><span className="text-muted">SLA:</span> {selected.sla.resolution}h</div>
                {selected.violation?.violated && (
                  <div className="text-red-600 font-medium">
                    ⚠ SLA vi phạm — {selected.violation.hoursElapsed}h / {selected.sla.resolution}h
                  </div>
                )}
              </div>

              {/* Action buttons */}
              <div className="flex flex-wrap gap-2 pt-2 border-t">
                {selected.status === "OPEN" && (
                  <button onClick={() => updateStatus(selected.id, "UNDER_REVIEW")} className="btn-primary text-xs">
                    Bắt đầu xem xét
                  </button>
                )}
                {selected.status === "UNDER_REVIEW" && (
                  <>
                    <button onClick={() => updateStatus(selected.id, "REFUNDED")} className="btn-primary text-xs !bg-emerald-600">
                      Hoàn tiền
                    </button>
                    <button onClick={() => updateStatus(selected.id, "REJECTED")} className="btn-primary text-xs !bg-red-600">
                      Từ chối
                    </button>
                  </>
                )}
                {["REFUNDED", "COMPENSATED", "REJECTED"].includes(selected.status) && (
                  <button onClick={() => updateStatus(selected.id, "CLOSED")} className="btn-primary text-xs">
                    Đóng
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
