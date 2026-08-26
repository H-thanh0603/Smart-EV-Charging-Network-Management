"use client";
import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { Icon } from "@/components/ui/Icon";

type OnboardingStation = {
  id: string;
  name: string;
  address: string;
  city: string;
  status: string;
  slotCount: number;
  createdAt: string;
};

const STATUS_LABEL: Record<string, string> = {
  DRAFT: "Nháp",
  PENDING_REVIEW: "Chờ duyệt",
  UNDER_INSPECTION: "Đang kiểm tra",
  CONFIGURING: "Đang cấu hình",
  TESTING: "Đang test",
  ACTIVE: "Hoạt động",
  REJECTED: "Từ chối",
  SUSPENDED: "Đình chỉ",
  DEACTIVATED: "Ngừng hoạt động",
};

const STATUS_COLOR: Record<string, string> = {
  DRAFT: "bg-gray-100 text-gray-700",
  PENDING_REVIEW: "bg-yellow-100 text-yellow-700",
  UNDER_INSPECTION: "bg-blue-100 text-blue-700",
  CONFIGURING: "bg-purple-100 text-purple-700",
  TESTING: "bg-cyan-100 text-cyan-700",
  ACTIVE: "bg-emerald-100 text-emerald-700",
  REJECTED: "bg-red-100 text-red-700",
  SUSPENDED: "bg-orange-100 text-orange-700",
  DEACTIVATED: "bg-gray-100 text-gray-500",
};

export default function OnboardingPage() {
  const [stations, setStations] = useState<OnboardingStation[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("");
  const [selected, setSelected] = useState<OnboardingStation | null>(null);
  const [advancing, setAdvancing] = useState(false);

  useEffect(() => {
    fetchStations();
  }, [filter]);

  const fetchStations = async () => {
    setLoading(true);
    const url = filter ? `/api/admin/onboarding?status=${filter}` : "/api/admin/onboarding";
    const res = await fetch(url);
    const data = await res.json();
    setStations(data.stations || []);
    setLoading(false);
  };

  const advanceStatus = async (stationId: string, newStatus: string) => {
    setAdvancing(true);
    try {
      await fetch("/api/admin/onboarding", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: stationId, status: newStatus }),
      });
      fetchStations();
      setSelected(null);
    } catch (e) {
      console.error(e);
    }
    setAdvancing(false);
  };

  const getNextAction = (status: string) => {
    const flow: Record<string, string> = {
      DRAFT: "Gửi duyệt",
      PENDING_REVIEW: "Phê duyệt",
      UNDER_INSPECTION: "Hoàn tất kiểm tra",
      CONFIGURING: "Bắt đầu test",
      TESTING: "Kích hoạt",
      REJECTED: "Chỉnh sửa lại",
      SUSPENDED: "Khôi phục",
    };
    return flow[status] || null;
  };

  const getNextStatus = (status: string) => {
    const flow: Record<string, string> = {
      DRAFT: "PENDING_REVIEW",
      PENDING_REVIEW: "UNDER_INSPECTION",
      UNDER_INSPECTION: "CONFIGURING",
      CONFIGURING: "TESTING",
      TESTING: "ACTIVE",
      REJECTED: "DRAFT",
      SUSPENDED: "ACTIVE",
    };
    return flow[status] || null;
  };

  return (
    <AppShell title="Đăng ký Trạm sạc">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-extrabold font-display flex items-center gap-2">
            <Icon name="building" className="w-6 h-6 text-emerald-500" />
            Đăng ký Trạm sạc
          </h2>
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="input-field text-sm"
          >
            <option value="">Tất cả</option>
            {Object.entries(STATUS_LABEL).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {["PENDING_REVIEW", "UNDER_INSPECTION", "CONFIGURING", "TESTING"].map((s) => (
            <button
              key={s}
              onClick={() => setFilter(filter === s ? "" : s)}
              className={`p-3 rounded-xl border text-left transition-all ${
                filter === s ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30" : "border-gray-200 dark:border-gray-700 hover:border-gray-300"
              }`}
            >
              <div className="text-xs text-muted">{STATUS_LABEL[s]}</div>
              <div className="text-xl font-bold mt-1">
                {stations.filter((st) => st.status === s).length}
              </div>
            </button>
          ))}
        </div>

        {/* Station list */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {Array(4).fill(0).map((_, i) => (
              <div key={i} className="h-32 rounded-xl bg-gray-100 dark:bg-gray-800 animate-pulse" />
            ))}
          </div>
        ) : stations.length === 0 ? (
          <div className="text-center py-12 text-muted">
            <Icon name="building" className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p>Không có trạm nào</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {stations.map((s) => (
              <div
                key={s.id}
                onClick={() => setSelected(s)}
                className="p-4 rounded-xl border border-gray-200 dark:border-gray-700 hover:border-emerald-400 transition-all cursor-pointer"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-bold">{s.name}</h3>
                    <p className="text-sm text-muted">{s.address}, {s.city}</p>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLOR[s.status] || ""}`}>
                    {STATUS_LABEL[s.status] || s.status}
                  </span>
                </div>
                <div className="mt-3 flex items-center justify-between text-xs text-muted">
                  <span>{s.slotCount} trụ sạc</span>
                  <span>{new Date(s.createdAt).toLocaleDateString("vi-VN")}</span>
                </div>
                {getNextAction(s.status) && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      const next = getNextStatus(s.status);
                      if (next) advanceStatus(s.id, next);
                    }}
                    disabled={advancing}
                    className="mt-3 w-full btn-primary text-xs"
                  >
                    {advancing ? "Đang xử lý..." : getNextAction(s.status)}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
