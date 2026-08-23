"use client";
import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { Icon } from "@/components/ui/Icon";
import { toast } from "@/components/ui/Toaster";

export default function AdminTariffsPage() {
  const [tariffs, setTariffs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({
    name: "",
    startHour: 0,
    endHour: 6,
    ratePerKwh: 2000,
    isPeak: false,
    active: true,
  });
  const [saving, setSaving] = useState(false);

  async function load() {
    try {
      const res = await fetch("/api/tariffs");
      const d = await res.json();
      setTariffs(Array.isArray(d) ? d : []);
    } catch {}
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/tariffs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (res.ok) {
        toast("Đã thêm khung giá điện mới!", "success");
        setForm({
          name: "",
          startHour: 0,
          endHour: 6,
          ratePerKwh: 2000,
          isPeak: false,
          active: true,
        });
        load();
      } else {
        const d = await res.json();
        toast(d.error || "Lỗi thêm biểu giá", "error");
      }
    } catch {
      toast("Lỗi kết nối máy chủ", "error");
    }
    setSaving(false);
  }

  async function del(id: string) {
    if (!confirm("Bạn có chắc muốn xoá khung giá này?")) return;
    try {
      await fetch(`/api/tariffs/${id}`, { method: "DELETE" });
      toast("Đã xoá biểu giá", "success");
      load();
    } catch {
      toast("Lỗi khi xoá biểu giá", "error");
    }
  }

  return (
    <AppShell title="Quản lý Biểu giá điện">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header Title */}
        <div>
          <h2 className="text-2xl font-extrabold font-display tracking-tight flex items-center gap-2.5">
            <Icon name="bolt" className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
            <span>Biểu giá điện Time-of-Use (ToU)</span>
          </h2>
          <p className="text-xs sm:text-sm text-muted mt-0.5">
            Thiết lập giá cước nạp theo khung giờ cao điểm / thấp điểm và kích hoạt ưu đãi sạc đêm
          </p>
        </div>

        {/* Add Tariff Form */}
        <div className="card volt-line p-6 sm:p-7 space-y-5 border-2" style={{ borderColor: "var(--border)" }}>
          <h3 className="font-bold text-base font-display">Thêm khung biểu giá mới</h3>
          <form onSubmit={create} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div>
              <label className="label">Tên khung giờ</label>
              <input
                type="text"
                placeholder="VD: Sạc đêm siêu tiết kiệm"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="input"
                required
              />
            </div>

            <div>
              <label className="label">Giờ bắt đầu (0-23h)</label>
              <input
                type="number"
                value={form.startHour}
                onChange={(e) => setForm({ ...form, startHour: parseInt(e.target.value) || 0 })}
                className="input font-mono font-bold"
                min="0"
                max="23"
                required
              />
            </div>

            <div>
              <label className="label">Giờ kết thúc (1-24h)</label>
              <input
                type="number"
                value={form.endHour}
                onChange={(e) => setForm({ ...form, endHour: parseInt(e.target.value) || 1 })}
                className="input font-mono font-bold"
                min="1"
                max="24"
                required
              />
            </div>

            <div>
              <label className="label">Giá cước (VND / kWh)</label>
              <input
                type="number"
                value={form.ratePerKwh}
                onChange={(e) => setForm({ ...form, ratePerKwh: parseFloat(e.target.value) || 0 })}
                className="input font-mono font-bold"
                required
              />
            </div>

            <div className="flex items-end">
              <label className="flex items-center gap-2.5 p-3 rounded-xl border cursor-pointer w-full hover:bg-slate-50 dark:hover:bg-slate-800 transition" style={{ borderColor: "var(--border)" }}>
                <input
                  type="checkbox"
                  checked={form.isPeak}
                  onChange={(e) => setForm({ ...form, isPeak: e.target.checked })}
                  className="accent-rose-500 rounded"
                />
                <span className="text-xs font-bold">⚡ Khung giờ cao điểm (Peak)</span>
              </label>
            </div>

            <div className="flex items-end">
              <button
                type="submit"
                disabled={saving || !form.name}
                className="btn-primary w-full !py-3 text-xs font-bold justify-center"
              >
                <Icon name="plus" className="w-3.5 h-3.5" />
                <span>{saving ? "Đang lưu..." : "Thêm biểu giá"}</span>
              </button>
            </div>
          </form>
        </div>

        {/* Tariffs Table */}
        <div className="card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-base font-display">Các khung giá đang áp dụng</h3>
            <span className="text-xs text-muted font-mono">{tariffs.length} khung giờ</span>
          </div>

          {loading ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="skeleton h-16 rounded-xl"></div>
              ))}
            </div>
          ) : tariffs.length === 0 ? (
            <div className="py-8 text-center text-muted text-xs">Chưa có khung biểu giá nào được tạo</div>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Tên khung giờ</th>
                    <th>Thời gian áp dụng</th>
                    <th>Giá cước (VND/kWh)</th>
                    <th>Phân loại</th>
                    <th className="text-right">Hành động</th>
                  </tr>
                </thead>
                <tbody>
                  {tariffs.map((t) => (
                    <tr key={t.id}>
                      <td className="font-bold">{t.name}</td>
                      <td className="font-mono text-xs text-muted">
                        {String(t.startHour).padStart(2, "0")}:00 → {String(t.endHour).padStart(2, "0")}:00
                      </td>
                      <td className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        {t.ratePerKwh.toLocaleString("vi-VN")} ₫
                      </td>
                      <td>
                        <span className={t.isPeak ? "badge-red text-[10px]" : "badge-green text-[10px]"}>
                          {t.isPeak ? "⚡ Cao điểm" : "Thấp điểm / Bình thường"}
                        </span>
                      </td>
                      <td className="text-right">
                        <button
                          onClick={() => del(t.id)}
                          className="text-xs font-bold text-rose-600 hover:underline"
                        >
                          Xoá
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
