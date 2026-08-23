"use client";
import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { Icon } from "@/components/ui/Icon";
import { toast } from "@/components/ui/Toaster";

const VINFAST_MODELS = [
  { name: "VF 3", battery: 18.6, connector: "CCS2" },
  { name: "VF 5 Plus", battery: 37.2, connector: "CCS2" },
  { name: "VF 6", battery: 59.6, connector: "CCS2" },
  { name: "VF 7", battery: 75.3, connector: "CCS2" },
  { name: "VF 8", battery: 87.7, connector: "CCS2" },
  { name: "VF 9", battery: 123.0, connector: "CCS2" },
  { name: "VF e34", battery: 42.0, connector: "CCS2" },
];

export default function DriverVehiclesPage() {
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    brand: "VinFast",
    model: "VF 5 Plus",
    licensePlate: "",
    connectorType: "CCS2",
    batteryKwh: 37.2,
    vinNumber: "",
  });

  async function load() {
    try {
      const res = await fetch("/api/vehicles");
      const d = await res.json();
      setVehicles(Array.isArray(d) ? d : []);
    } catch {}
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!form.licensePlate.trim()) {
      toast("Vui lòng nhập biển số xe", "error");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/vehicles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const d = await res.json();
      if (!res.ok) {
        toast(d.error || "Lỗi thêm phương tiện", "error");
        setSaving(false);
        return;
      }
      toast("Đã thêm xe vào danh sách quản lý!", "success");
      setShowForm(false);
      setForm({ ...form, licensePlate: "", vinNumber: "" });
      load();
    } catch {
      toast("Lỗi kết nối máy chủ", "error");
    }
    setSaving(false);
  }

  function pickModel(m: (typeof VINFAST_MODELS)[0]) {
    setForm({
      ...form,
      brand: "VinFast",
      model: m.name,
      batteryKwh: m.battery,
      connectorType: m.connector,
    });
  }

  return (
    <AppShell title="Quản lý Phương tiện">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header Title */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold font-display tracking-tight flex items-center gap-2.5">
              <Icon name="car" className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
              <span>Đội xe điện (Fleet Vehicles)</span>
            </h2>
            <p className="text-xs sm:text-sm text-muted mt-0.5">
              Đăng ký xe để tự động áp dụng biểu giá chiết khấu doanh nghiệp và kiểm tra cổng sạc tương thích
            </p>
          </div>
          <button
            onClick={() => setShowForm(!showForm)}
            className="btn-primary text-xs font-bold self-start sm:self-auto"
          >
            <Icon name={showForm ? "x" : "plus"} className="w-4 h-4" />
            <span>{showForm ? "Đóng biểu mẫu" : "+ Đăng ký xe mới"}</span>
          </button>
        </div>

        {/* ADD VEHICLE FORM */}
        {showForm && (
          <div className="card volt-line p-6 sm:p-7 space-y-5 animate-fadeIn border-2 border-emerald-500/30">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-600 flex items-center justify-center">
                <Icon name="car" className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-bold text-base font-display">Thêm phương tiện xe điện</h3>
                <p className="text-xs text-muted">Chọn nhanh dòng xe VinFast hoặc điền thông tin chi tiết</p>
              </div>
            </div>

            {/* Quick VinFast Models Pills */}
            <div className="space-y-2">
              <label className="label">Chọn nhanh dòng xe VinFast</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {VINFAST_MODELS.map((m) => (
                  <button
                    key={m.name}
                    type="button"
                    onClick={() => pickModel(m)}
                    className={`p-3 rounded-xl border-2 text-left transition ${
                      form.model === m.name && form.brand === "VinFast"
                        ? "border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 shadow-sm"
                        : "border-slate-200 dark:border-slate-800 hover:border-emerald-300"
                    }`}
                  >
                    <p className="font-bold text-xs font-display">{m.name}</p>
                    <p className="text-[10px] text-muted mt-0.5">{m.battery} kWh • {m.connector}</p>
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={create} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="label">Hãng sản xuất</label>
                  <select
                    value={form.brand}
                    onChange={(e) => setForm({ ...form, brand: e.target.value })}
                    className="input"
                  >
                    <option value="VinFast">VinFast</option>
                    <option value="Tesla">Tesla</option>
                    <option value="BYD">BYD</option>
                    <option value="Hyundai">Hyundai</option>
                    <option value="Kia">Kia</option>
                    <option value="MG">MG</option>
                    <option value="Khác">Hãng khác</option>
                  </select>
                </div>

                <div>
                  <label className="label">Tên phiên bản / Model</label>
                  <input
                    type="text"
                    value={form.model}
                    onChange={(e) => setForm({ ...form, model: e.target.value })}
                    className="input font-bold"
                    required
                  />
                </div>

                <div>
                  <label className="label">Biển số xe (Bắt buộc)</label>
                  <input
                    type="text"
                    placeholder="VD: 51K-987.65"
                    value={form.licensePlate}
                    onChange={(e) => setForm({ ...form, licensePlate: e.target.value.toUpperCase() })}
                    className="input font-mono font-bold uppercase tracking-wider"
                    required
                  />
                </div>

                <div>
                  <label className="label">Chuẩn cổng sạc</label>
                  <select
                    value={form.connectorType}
                    onChange={(e) => setForm({ ...form, connectorType: e.target.value })}
                    className="input font-bold"
                  >
                    <option value="CCS2">CCS2 (Tiêu chuẩn VinFast & Châu Âu)</option>
                    <option value="Type2">Type 2 (AC Tiêu chuẩn)</option>
                    <option value="CHAdeMO">CHAdeMO (Nhật Bản)</option>
                    <option value="GB/T">GB/T (Trung Quốc)</option>
                  </select>
                </div>

                <div>
                  <label className="label">Dung lượng pin (kWh)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={form.batteryKwh}
                    onChange={(e) => setForm({ ...form, batteryKwh: parseFloat(e.target.value) || 0 })}
                    className="input font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="label">Số khung / VIN (Tùy chọn)</label>
                  <input
                    type="text"
                    placeholder="VD: VF8XXXXXXXX"
                    value={form.vinNumber}
                    onChange={(e) => setForm({ ...form, vinNumber: e.target.value.toUpperCase() })}
                    className="input font-mono uppercase text-xs"
                  />
                </div>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={saving || !form.licensePlate}
                  className="btn-primary flex-1 !py-3 font-bold text-xs justify-center"
                >
                  <Icon name="check" className="w-4 h-4" />
                  <span>{saving ? "Đang lưu..." : "Xác nhận thêm xe"}</span>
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

        {/* VEHICLES LIST */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[1, 2].map((i) => (
              <div key={i} className="skeleton h-36 rounded-2xl"></div>
            ))}
          </div>
        ) : vehicles.length === 0 ? (
          <div className="card p-12 text-center space-y-3">
            <Icon name="car" className="w-12 h-12 mx-auto text-muted opacity-40" />
            <p className="font-bold text-base font-display">Chưa có phương tiện nào</p>
            <p className="text-xs text-muted max-w-sm mx-auto">
              Đăng ký xe của bạn để dễ dàng theo dõi mức tiêu hao năng lượng và nhận ưu đãi từ mạng lưới.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {vehicles.map((v) => (
              <div
                key={v.id}
                className="card volt-line p-6 space-y-4 border-2 shadow-sm hover:shadow-md transition-all"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white text-2xl shadow-md">
                      🚗
                    </div>
                    <div>
                      <h3 className="font-bold text-base font-display">{v.brand} {v.model}</h3>
                      <p className="text-base font-black font-mono tracking-wider text-emerald-600 dark:text-emerald-400">
                        {v.licensePlate}
                      </p>
                    </div>
                  </div>

                  {v.fleet && (
                    <span className="badge-purple font-mono text-[11px] font-bold">
                      🏢 {v.fleet.code} (-{v.fleet.discountRate}%)
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t text-xs font-medium" style={{ borderColor: "var(--border)" }}>
                  <div className="p-2.5 rounded-xl border flex items-center justify-between" style={{ background: "var(--surface-2)", borderColor: "var(--border)" }}>
                    <span className="text-muted">Cổng sạc:</span>
                    <span className="font-bold text-slate-800 dark:text-slate-200">{v.connectorType}</span>
                  </div>
                  <div className="p-2.5 rounded-xl border flex items-center justify-between" style={{ background: "var(--surface-2)", borderColor: "var(--border)" }}>
                    <span className="text-muted">Dung lượng:</span>
                    <span className="font-bold font-mono text-cyan-600">{v.batteryKwh} kWh</span>
                  </div>
                </div>

                {v.vinNumber && (
                  <p className="text-[11px] text-muted font-mono truncate">
                    Số VIN: {v.vinNumber}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
