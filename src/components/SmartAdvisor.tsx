"use client";

import { useState } from "react";
import Link from "next/link";

type Recommendation = {
  stationId: string;
  stationName: string;
  address: string;
  slotId: string | null;
  slotNumber: string | null;
  powerKw: number;
  distanceKm: number | null;
  availableNow: boolean;
  waitMinutes: number;
  chargeMinutes: number;
  totalMinutes: number;
  pricePerKwh: number;
  estimatedCost: number;
  potentialSaving: number;
  score: number;
  rank: number;
  reasons: string[];
  warnings: string[];
};

export default function SmartAdvisor() {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [energyKwh, setEnergyKwh] = useState("20");
  const [connectorType, setConnectorType] = useState("");
  const [useLocation, setUseLocation] = useState(true);
  const [items, setItems] = useState<Recommendation[]>([]);

  async function analyze() {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ energyKwh, limit: "3" });
      if (connectorType) params.set("connectorType", connectorType);
      if (useLocation && navigator.geolocation) {
        const pos = await new Promise<GeolocationPosition | null>((resolve) => {
          navigator.geolocation.getCurrentPosition(resolve, () => resolve(null), { timeout: 5000, enableHighAccuracy: true });
        });
        if (pos) {
          params.set("lat", String(pos.coords.latitude));
          params.set("lng", String(pos.coords.longitude));
        }
      }
      const res = await fetch(`/api/advisor/smart?${params}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Không thể phân tích");
      setItems(data.recommendations || []);
      if ((data.recommendations || []).length === 0) setError("Không tìm thấy trạm phù hợp với điều kiện hiện tại");
    } catch (e: any) {
      setError(e.message || "Không thể phân tích lúc này");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="card overflow-hidden border-emerald-500/20 bg-gradient-to-br from-emerald-50/80 via-white to-cyan-50/60 dark:from-emerald-950/30 dark:via-slate-900 dark:to-cyan-950/20">
      <button onClick={() => setOpen(!open)} className="w-full p-4 flex items-center justify-between text-left">
        <div>
          <div className="text-[11px] font-black uppercase tracking-[0.18em] text-emerald-600">Smart Charge Advisor</div>
          <h3 className="text-lg font-extrabold mt-0.5">Chọn trạm và thời điểm sạc tối ưu trong một chạm</h3>
          <p className="text-xs text-muted mt-1">Cân bằng giá realtime, quãng đường, thời gian chờ, công suất trụ và khung giờ rẻ hơn.</p>
        </div>
        <span className="btn-secondary text-xs shrink-0 ml-4">{open ? "Thu gọn" : "Phân tích ngay"}</span>
      </button>

      {open && (
        <div className="px-4 pb-4 space-y-4 border-t border-emerald-500/10">
          <div className="grid sm:grid-cols-4 gap-3 pt-4">
            <label className="text-xs font-bold text-muted">
              Năng lượng cần sạc (kWh)
              <input className="input mt-1" type="number" min="1" max="150" value={energyKwh} onChange={(e) => setEnergyKwh(e.target.value)} />
            </label>
            <label className="text-xs font-bold text-muted">
              Connector
              <select className="input mt-1" value={connectorType} onChange={(e) => setConnectorType(e.target.value)}>
                <option value="">Mọi chuẩn</option>
                <option value="CCS2">CCS2</option>
                <option value="CCS1">CCS1</option>
                <option value="CHAdeMO">CHAdeMO</option>
                <option value="Type2">Type2</option>
              </select>
            </label>
            <label className="flex items-end gap-2 text-xs font-bold text-muted pb-2">
              <input type="checkbox" checked={useLocation} onChange={(e) => setUseLocation(e.target.checked)} />
              Dùng vị trí hiện tại
            </label>
            <div className="flex items-end">
              <button onClick={analyze} disabled={loading} className="btn-primary w-full disabled:opacity-60">
                {loading ? "Đang tính toán..." : "Tối ưu lựa chọn"}
              </button>
            </div>
          </div>

          {error && <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 text-xs font-semibold">{error}</div>}

          {items.length > 0 && (
            <div className="grid lg:grid-cols-3 gap-3">
              {items.map((r) => (
                <article key={r.stationId} className={`rounded-2xl border p-4 bg-white/80 dark:bg-slate-900/80 ${r.rank === 1 ? "border-emerald-400 shadow-lg shadow-emerald-500/10" : "border-slate-200 dark:border-slate-800"}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-[10px] font-black uppercase tracking-wider text-emerald-600">#{r.rank} · điểm {r.score}/100</div>
                      <h4 className="font-extrabold mt-1 leading-tight">{r.stationName}</h4>
                      <p className="text-[11px] text-muted mt-1 line-clamp-2">{r.address}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-lg font-black text-emerald-600">{r.estimatedCost.toLocaleString("vi-VN")}₫</div>
                      <div className="text-[10px] text-muted">{r.pricePerKwh.toLocaleString("vi-VN")}₫/kWh</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 my-3 text-center">
                    <div className="rounded-xl bg-slate-100 dark:bg-slate-800 p-2"><b className="text-xs">{r.distanceKm == null ? "—" : `${r.distanceKm} km`}</b><span className="block text-[10px] text-muted">khoảng cách</span></div>
                    <div className="rounded-xl bg-slate-100 dark:bg-slate-800 p-2"><b className="text-xs">{r.waitMinutes} ph</b><span className="block text-[10px] text-muted">chờ</span></div>
                    <div className="rounded-xl bg-slate-100 dark:bg-slate-800 p-2"><b className="text-xs">{r.powerKw} kW</b><span className="block text-[10px] text-muted">công suất</span></div>
                  </div>

                  <ul className="space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                    {r.reasons.slice(0, 4).map((reason) => <li key={reason}>• {reason}</li>)}
                  </ul>
                  {r.warnings.length > 0 && <p className="mt-2 text-[11px] font-semibold text-amber-600">{r.warnings[0]}</p>}
                  <div className="mt-3 flex items-center justify-between gap-2">
                    {r.potentialSaving > 5000 ? <span className="badge-green">Tiết kiệm tới {r.potentialSaving.toLocaleString("vi-VN")}₫</span> : <span className="text-[11px] text-muted">{r.availableNow ? "Có thể sạc ngay" : "Đang bận"}</span>}
                    {r.slotId ? (
                      <Link className="btn-primary !py-1.5 text-xs" href={`/reservations/new?slotId=${r.slotId}&stationName=${encodeURIComponent(r.stationName)}`}>Đặt trụ {r.slotNumber}</Link>
                    ) : <span className="text-[11px] font-bold text-muted">Chờ trụ trống</span>}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
