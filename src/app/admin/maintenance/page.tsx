"use client";
import { useEffect, useState, useMemo } from "react";
import AppShell from "@/components/AppShell";
import { Icon } from "@/components/ui/Icon";
import { toast } from "@/components/ui/Toaster";

const PAGE_SIZE = 10;

export default function AdminMaintenancePage() {
  const [tickets, setTickets] = useState<any[]>([]);
  const [stations, setStations] = useState<any[]>([]);
  const [techs, setTechs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    stationId: "",
    slotId: "",
    title: "",
    description: "",
    priority: "MEDIUM",
    assignedToId: "",
  });
  const [filter, setFilter] = useState("ALL");
  const [page, setPage] = useState(1);

  async function load() {
    try {
      const [t, s, u] = await Promise.all([
        fetch("/api/maintenance").then((r) => r.json()),
        fetch("/api/stations").then((r) => r.json()),
        fetch("/api/admin/users")
          .then((r) => r.json())
          .catch(() => []),
      ]);
      setTickets(Array.isArray(t) ? t : []);
      setStations(Array.isArray(s) ? s : []);
      setTechs(Array.isArray(u) ? u.filter((x: any) => x.role === "TECHNICIAN") : []);
    } catch {}
    setLoading(false);
  }

  useEffect(() => {
    const u = localStorage.getItem("user");
    if (u) setUser(JSON.parse(u));
    load();
  }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!form.stationId || !form.title || !form.description) return;
    setSaving(true);
    try {
      const res = await fetch("/api/maintenance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (res.ok) {
        toast("Tạo phiếu bảo trì thành công!", "success");
        setShowForm(false);
        setForm({
          stationId: "",
          slotId: "",
          title: "",
          description: "",
          priority: "MEDIUM",
          assignedToId: "",
        });
        load();
      } else {
        toast("Lỗi tạo phiếu bảo trì", "error");
      }
    } catch {
      toast("Lỗi kết nối máy chủ", "error");
    }
    setSaving(false);
  }

  async function updateStatus(id: string, status: string) {
    try {
      const res = await fetch(`/api/maintenance/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        toast(`Cập nhật trạng thái ticket: ${status}`, "success");
        load();
      }
    } catch {
      toast("Lỗi cập nhật", "error");
    }
  }

  const filtered = useMemo(
    () => (filter === "ALL" ? tickets : tickets.filter((t) => t.status === filter)),
    [tickets, filter]
  );
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE) || 1;
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  useEffect(() => {
    setPage(1);
  }, [filter]);

  const selectedStation = stations.find((s) => s.id === form.stationId);

  return (
    <AppShell title="Quản lý Bảo trì & Điều phối">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header Title */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold font-display tracking-tight flex items-center gap-2.5">
              <Icon name="wrench" className="w-6 h-6 text-amber-500" />
              <span>Hệ thống Bảo trì & Điều phối Hiện trường</span>
            </h2>
            <p className="text-xs sm:text-sm text-muted mt-0.5">
              Theo dõi sự cố phần cứng, cảnh báo ngắt kết nối và điều động kỹ thuật viên
            </p>
          </div>

          {user?.role === "ADMIN" && (
            <button
              onClick={() => setShowForm(!showForm)}
              className="btn-primary text-xs font-bold self-start sm:self-auto !bg-amber-600 hover:!bg-amber-700"
            >
              <Icon name={showForm ? "x" : "plus"} className="w-3.5 h-3.5" />
              <span>{showForm ? "Đóng biểu mẫu" : "+ Tạo ticket bảo trì"}</span>
            </button>
          )}
        </div>

        {/* CREATE TICKET FORM */}
        {showForm && (
          <div className="card volt-line p-6 sm:p-7 space-y-5 animate-fadeIn border-2 border-amber-500/30">
            <h3 className="font-bold text-base font-display">Tạo phiếu yêu cầu bảo trì mới</h3>
            <form onSubmit={create} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="label">Trạm sạc xảy ra sự cố</label>
                  <select
                    value={form.stationId}
                    onChange={(e) => setForm({ ...form, stationId: e.target.value, slotId: "" })}
                    className="input font-bold"
                    required
                  >
                    <option value="">Chọn trạm sạc...</option>
                    {stations.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="label">Trụ sạc cụ thể (Tùy chọn)</label>
                  <select
                    value={form.slotId}
                    onChange={(e) => setForm({ ...form, slotId: e.target.value })}
                    className="input"
                    disabled={!form.stationId}
                  >
                    <option value="">Toàn bộ trạm / Không chỉ định</option>
                    {selectedStation?.slots?.map((sl: any) => (
                      <option key={sl.id} value={sl.id}>
                        Trụ #{sl.slotNumber} ({sl.connectorType} • {sl.powerKw}kW)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-span-1 sm:col-span-2">
                  <label className="label">Tiêu đề sự cố</label>
                  <input
                    type="text"
                    placeholder="VD: Trụ #2 lỗi ngắt mạch tiếp địa"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    className="input font-bold"
                    required
                  />
                </div>

                <div className="col-span-1 sm:col-span-2">
                  <label className="label">Mô tả chi tiết hiện trường</label>
                  <textarea
                    placeholder="Mô tả triệu chứng, mã lỗi OCPP hoặc phản ánh từ người dùng..."
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="input text-xs"
                    rows={3}
                    required
                  ></textarea>
                </div>

                <div>
                  <label className="label">Mức độ ưu tiên</label>
                  <select
                    value={form.priority}
                    onChange={(e) => setForm({ ...form, priority: e.target.value })}
                    className="input font-bold"
                  >
                    <option value="LOW">🟢 LOW - Thấp (Định kỳ)</option>
                    <option value="MEDIUM">🟡 MEDIUM - Trung bình</option>
                    <option value="HIGH">🟠 HIGH - Cao (Mất cổng sạc)</option>
                    <option value="CRITICAL">🔴 CRITICAL - Khẩn cấp (Sập trạm/Cháy nổ)</option>
                  </select>
                </div>

                <div>
                  <label className="label">Chỉ định Kỹ thuật viên</label>
                  <select
                    value={form.assignedToId}
                    onChange={(e) => setForm({ ...form, assignedToId: e.target.value })}
                    className="input"
                  >
                    <option value="">Chờ phân công sau</option>
                    {techs.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.email})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="btn-primary !bg-amber-600 hover:!bg-amber-700 !py-3 text-xs font-bold flex-1 justify-center"
                >
                  <Icon name="check" className="w-3.5 h-3.5" />
                  <span>{saving ? "Đang tạo..." : "Xác nhận tạo Ticket"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="btn-secondary !py-3 text-xs"
                >
                  Hủy
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Filter Pills */}
        <div className="flex items-center gap-1.5 p-1 rounded-xl border shadow-sm w-fit overflow-x-auto" style={{ background: "var(--card-bg)", borderColor: "var(--border)" }}>
          {[
            { k: "ALL", l: `Tất cả (${tickets.length})` },
            { k: "OPEN", l: "Mới mở" },
            { k: "IN_PROGRESS", l: "Đang sửa" },
            { k: "RESOLVED", l: "Đã sửa xong" },
            { k: "CLOSED", l: "Đã đóng" },
          ].map((s) => (
            <button
              key={s.k}
              onClick={() => setFilter(s.k)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition ${
                filter === s.k
                  ? "bg-amber-500 text-white shadow-sm shadow-amber-500/30"
                  : "text-muted hover:text-amber-600"
              }`}
            >
              {s.l}
            </button>
          ))}
        </div>

        {/* Tickets List */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="skeleton h-32 rounded-2xl"></div>
            ))}
          </div>
        ) : paged.length === 0 ? (
          <div className="card p-12 text-center text-muted space-y-2">
            <Icon name="check" className="w-10 h-10 mx-auto opacity-40 text-emerald-500" />
            <p className="font-bold text-base">Không có ticket nào trong trạng thái này</p>
          </div>
        ) : (
          <div className="space-y-3.5">
            {paged.map((t) => {
              const isCrit = t.priority === "CRITICAL";
              const isHigh = t.priority === "HIGH";
              const isProgress = t.status === "IN_PROGRESS";
              const isResolved = t.status === "RESOLVED";

              return (
                <div
                  key={t.id}
                  className="card volt-line p-5 space-y-3.5 border-2 shadow-sm hover:shadow-md transition-all"
                  style={{ borderColor: "var(--border)" }}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`w-2.5 h-2.5 rounded-full ${
                          isCrit ? "bg-rose-500 animate-pulse" : isHigh ? "bg-orange-500" : "bg-amber-400"
                        }`}
                      ></span>
                      <h3 className="font-bold text-base font-display">{t.title}</h3>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                          isCrit
                            ? "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                            : isHigh
                            ? "bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300"
                            : "bg-slate-100 text-slate-700 dark:bg-slate-800"
                        }`}
                      >
                        {t.priority}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                          isResolved
                            ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                            : isProgress
                            ? "bg-cyan-100 text-cyan-700 dark:bg-cyan-950 dark:text-cyan-300"
                            : "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300"
                        }`}
                      >
                        {t.status}
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    {t.description}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t text-xs text-muted" style={{ borderColor: "var(--border)" }}>
                    <div className="flex items-center gap-3">
                      <span className="flex items-center gap-1 font-semibold text-slate-800 dark:text-slate-200">
                        <Icon name="mappin" className="w-3.5 h-3.5 text-emerald-600" />
                        {t.station?.name} {t.slot ? `(Trụ #${t.slot.slotNumber})` : ""}
                      </span>
                      <span>•</span>
                      <span>Kỹ thuật: <strong>{t.assignedTo?.name || "Chưa gán"}</strong></span>
                    </div>

                    <div className="flex items-center gap-2">
                      {t.status === "OPEN" && (
                        <button
                          onClick={() => updateStatus(t.id, "IN_PROGRESS")}
                          className="px-3 py-1 rounded-lg text-xs font-bold bg-cyan-100 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-200 hover:bg-cyan-200 transition"
                        >
                          ▶ Tiếp nhận sửa
                        </button>
                      )}
                      {t.status === "IN_PROGRESS" && (
                        <button
                          onClick={() => updateStatus(t.id, "RESOLVED")}
                          className="px-3 py-1 rounded-lg text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200 hover:bg-emerald-200 transition"
                        >
                          ✓ Xác nhận hoàn tất
                        </button>
                      )}
                      {user?.role === "ADMIN" && t.status !== "CLOSED" && (
                        <button
                          onClick={() => updateStatus(t.id, "CLOSED")}
                          className="px-3 py-1 rounded-lg text-xs font-bold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 hover:bg-slate-200 transition"
                        >
                          Đóng Ticket
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            {totalPages > 1 && (
              <div className="flex justify-between items-center pt-2">
                <p className="text-xs text-muted">Trang {page} / {totalPages}</p>
                <div className="flex gap-2">
                  <button
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="btn-secondary !py-1 !px-3 text-xs"
                  >
                    ‹ Trước
                  </button>
                  <button
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={page === totalPages}
                    className="btn-secondary !py-1 !px-3 text-xs"
                  >
                    Sau ›
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
