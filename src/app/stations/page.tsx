"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import AppShell from "@/components/AppShell";
import { Icon } from "@/components/ui/Icon";
import SmartAdvisor from "@/components/SmartAdvisor";

const StationMap = dynamic(() => import("@/components/StationMap"), { ssr: false });

export default function StationsPage() {
  const [stations, setStations] = useState<any[]>([]);
  const [view, setView] = useState<"list" | "map" | "near">("list");
  const [search, setSearch] = useState("");
  const [district, setDistrict] = useState("ALL");
  const [connector, setConnector] = useState("ALL");
  const [power, setPower] = useState("ALL");
  const [brand, setBrand] = useState("ALL");
  const [statusF, setStatusF] = useState("ALL");
  const [sortBy, setSortBy] = useState("default");
  const [amenityF, setAmenityF] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [userLoc, setUserLoc] = useState<{ lat: number; lng: number } | null>(null);
  const [locError, setLocError] = useState("");
  const [findingLoc, setFindingLoc] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);

  const activeFilterCount =
    (district !== "ALL" ? 1 : 0) + (connector !== "ALL" ? 1 : 0) + (power !== "ALL" ? 1 : 0) +
    (brand !== "ALL" ? 1 : 0) + (statusF !== "ALL" ? 1 : 0) + (sortBy !== "default" ? 1 : 0) + amenityF.length;

  function resetFilters() {
    setDistrict("ALL");
    setConnector("ALL");
    setPower("ALL");
    setBrand("ALL");
    setStatusF("ALL");
    setSortBy("default");
    setAmenityF([]);
  }

  async function loadLive() {
    try {
      const res = await fetch("/api/stations/live", { credentials: "include" });
      if (res.ok) setStations(await res.json());
    } catch {}
    setLoading(false);
  }

  useEffect(() => {
    loadLive();
    const interval = setInterval(loadLive, 15000);
    return () => clearInterval(interval);
  }, []);

  function findNearMe() {
    setLocError("");
    setFindingLoc(true);
    if (!navigator.geolocation) {
      setLocError("Trình duyệt không hỗ trợ định vị GPS");
      setFindingLoc(false);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLoc({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setView("near");
        setFindingLoc(false);
      },
      (err) => {
        setLocError("Không thể lấy vị trí hiện tại: " + err.message);
        setFindingLoc(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }

  function haversine(lat1: number, lon1: number, lat2: number, lon2: number) {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  const districts = useMemo(() => {
    return Array.from(new Set(stations.map((s) => s.district).filter(Boolean))) as string[];
  }, [stations]);

  const filtered = useMemo(() => {
    let list = stations.filter((s) => {
      if (search) {
        const q = search.toLowerCase();
        if (!s.name.toLowerCase().includes(q) && !s.address.toLowerCase().includes(q)) return false;
      }
      if (district !== "ALL" && s.district !== district) return false;
      if (connector !== "ALL" && !s.slots?.some((sl: any) => sl.connectorType === connector)) return false;
      if (power !== "ALL" && !s.slots?.some((sl: any) => sl.powerKw === parseFloat(power))) return false;
      if (brand !== "ALL" && s.brand !== brand) return false;
      if (statusF !== "ALL" && s.status !== statusF) return false;
      if (amenityF.length > 0) {
        const stationAm = (s.amenities || "").split(",");
        if (!amenityF.every((a) => stationAm.includes(a))) return false;
      }
      return true;
    });

    if (view === "near" && userLoc) {
      list = list
        .filter((s) => s.lat && s.lng)
        .map((s) => ({ ...s, distance: haversine(userLoc.lat, userLoc.lng, s.lat, s.lng) }))
        .sort((a, b) => (a.distance || 0) - (b.distance || 0));
    }

    if (sortBy === "rating") list = [...list].sort((a, b) => (b.rating || 0) - (a.rating || 0));
    else if (sortBy === "available") list = [...list].sort((a, b) => (b.available || 0) - (a.available || 0));
    else if (sortBy === "distance" && userLoc) {
      list = list
        .filter((s) => s.lat && s.lng)
        .map((s) => ({ ...s, distance: s.distance ?? haversine(userLoc.lat, userLoc.lng, s.lat, s.lng) }))
        .sort((a, b) => (a.distance || 0) - (b.distance || 0));
    }
    return list;
  }, [stations, search, district, connector, power, brand, statusF, amenityF, sortBy, view, userLoc]);

  return (
    <AppShell title="Mạng lưới Trạm sạc" public>
      <div className="max-w-7xl mx-auto space-y-5">
        {/* Top Header & View Switcher */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold font-display tracking-tight">Trạm sạc xe điện</h2>
            <p className="text-xs sm:text-sm text-muted mt-0.5">
              Tìm kiếm, xem tình trạng trụ sạc thời gian thực và đặt chỗ trước
            </p>
          </div>

          {/* View Mode Buttons */}
          <div className="flex items-center gap-1.5 p-1 rounded-xl shadow-sm border self-start sm:self-auto" style={{ background: "var(--card-bg)", borderColor: "var(--border)" }}>
            {[
              { k: "list", l: "list", t: "Danh sách" },
              { k: "map", l: "map", t: "Bản đồ" },
              { k: "near", l: "mappin", t: "Gần tôi" },
            ].map((v) => (
              <button
                key={v.k}
                onClick={() => (v.k === "near" ? findNearMe() : setView(v.k as any))}
                title={v.t}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                  view === v.k
                    ? "bg-emerald-500 text-white shadow-sm shadow-emerald-500/30"
                    : "text-slate-600 dark:text-slate-400 hover:text-emerald-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                <Icon name={v.l} className="w-3.5 h-3.5" />
                <span>{v.t}</span>
              </button>
            ))}
          </div>
        </div>

        <SmartAdvisor />

        {/* Location notifications */}
        {locError && (
          <div className="card p-3.5 bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
            <Icon name="warning" className="w-4 h-4 shrink-0" />
            <span>{locError}</span>
          </div>
        )}

        {findingLoc && (
          <div className="card p-3.5 text-xs flex items-center gap-2 text-emerald-600">
            <Icon name="refresh" className="w-4 h-4 animate-spin" />
            <span>Đang kích hoạt GPS và quét trạm sạc gần nhất...</span>
          </div>
        )}

        {view === "near" && userLoc && (
          <div className="card p-3.5 bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Icon name="mappin" className="w-4 h-4 text-emerald-600 animate-pulse" />
              <span>Đã xác định vị trí của bạn — Đang hiển thị danh sách sắp xếp theo khoảng cách</span>
            </div>
            <button onClick={() => setView("list")} className="text-emerald-600 font-bold hover:underline">
              Đặt lại
            </button>
          </div>
        )}

        {/* Search & Filter Controls */}
        <div className="card p-4 space-y-3">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Icon name="search" className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
              <input
                type="text"
                placeholder="Tìm theo tên trạm, địa chỉ, quận..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="input pl-10 pr-10"
              />
              {search && (
                <button
                  onClick={() => setSearch("")}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted hover:text-slate-800"
                >
                  <Icon name="x" className="w-4 h-4" />
                </button>
              )}
            </div>

            <button
              onClick={() => setFilterOpen(!filterOpen)}
              className={`btn-secondary text-xs font-semibold !py-2.5 flex items-center gap-2 shrink-0 ${
                activeFilterCount > 0 ? "!border-emerald-500 !text-emerald-600" : ""
              }`}
            >
              <Icon name="filter" className="w-4 h-4" />
              <span>Bộ lọc</span>
              {activeFilterCount > 0 && <span className="badge-green">{activeFilterCount}</span>}
              <Icon name="chevrondown" className={`w-3.5 h-3.5 transition-transform ${filterOpen ? "rotate-180" : ""}`} />
            </button>
          </div>

          {/* Active Filter Badges */}
          {activeFilterCount > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t" style={{ borderColor: "var(--border)" }}>
              <span className="text-[11px] font-bold text-muted uppercase tracking-wider">Đang lọc:</span>
              {district !== "ALL" && (
                <button onClick={() => setDistrict("ALL")} className="badge-cyan hover:opacity-80">
                  Quận: {district} ✕
                </button>
              )}
              {connector !== "ALL" && (
                <button onClick={() => setConnector("ALL")} className="badge-cyan hover:opacity-80">
                  Chuẩn: {connector} ✕
                </button>
              )}
              {power !== "ALL" && (
                <button onClick={() => setPower("ALL")} className="badge-cyan hover:opacity-80">
                  Công suất: {power} kW ✕
                </button>
              )}
              {brand !== "ALL" && (
                <button onClick={() => setBrand("ALL")} className="badge-cyan hover:opacity-80">
                  Hãng: {brand} ✕
                </button>
              )}
              {statusF !== "ALL" && (
                <button onClick={() => setStatusF("ALL")} className="badge-cyan hover:opacity-80">
                  Trạng thái: {statusF} ✕
                </button>
              )}
              {sortBy !== "default" && (
                <button onClick={() => setSortBy("default")} className="badge-cyan hover:opacity-80">
                  Sắp xếp: {sortBy} ✕
                </button>
              )}
              <button onClick={resetFilters} className="text-xs text-rose-600 hover:underline font-semibold ml-2">
                Xóa tất cả bộ lọc
              </button>
            </div>
          )}

          {/* Expandable Filter Grid */}
          {filterOpen && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-3 border-t animate-fadeIn" style={{ borderColor: "var(--border)" }}>
              <div>
                <label className="label">Khu vực / Quận</label>
                <select value={district} onChange={(e) => setDistrict(e.target.value)} className="input">
                  <option value="ALL">Tất cả quận / huyện</option>
                  {districts.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="label">Chuẩn đầu cắm sạc</label>
                <select value={connector} onChange={(e) => setConnector(e.target.value)} className="input">
                  <option value="ALL">Tất cả chuẩn sạc</option>
                  {["CCS2", "CHAdeMO", "Type2", "GB/T"].map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="label">Mạng lưới / Thương hiệu</label>
                <select value={brand} onChange={(e) => setBrand(e.target.value)} className="input">
                  <option value="ALL">Tất cả thương hiệu</option>
                  <option value="V-GREEN">V-GREEN (VinFast)</option>
                  <option value="ChargePlus">ChargePlus</option>
                  <option value="EVOne">EVOne</option>
                </select>
              </div>

              <div>
                <label className="label">Tình trạng trụ</label>
                <select value={statusF} onChange={(e) => setStatusF(e.target.value)} className="input">
                  <option value="ALL">Mọi trạng thái</option>
                  <option value="FREE">Còn trụ trống</option>
                  <option value="BUSY">Sắp đầy (Đông)</option>
                  <option value="FULL">Hết trụ trống</option>
                </select>
              </div>

              <div>
                <label className="label">Ưu tiên sắp xếp</label>
                <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="input">
                  <option value="default">Mặc định</option>
                  <option value="rating">Đánh giá sao cao nhất</option>
                  <option value="available">Nhiều trụ trống nhất</option>
                  <option value="distance">Khoảng cách gần nhất</option>
                </select>
              </div>

              <div>
                <label className="label">Mức công suất tối thiểu</label>
                <select value={power} onChange={(e) => setPower(e.target.value)} className="input">
                  <option value="ALL">Mọi công suất</option>
                  <option value="7">7 kW (AC Chậm)</option>
                  <option value="22">22 kW (AC Vừa)</option>
                  <option value="50">50 kW (DC Nhanh)</option>
                  <option value="100">100 kW+ (DC Siêu nhanh)</option>
                  <option value="150">150 kW+ (DC Supercharge)</option>
                </select>
              </div>
            </div>
          )}
        </div>

        {/* Results Container */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="skeleton h-64"></div>
            ))}
          </div>
        ) : view === "map" ? (
          filtered.length === 0 ? (
            <div className="card p-12 text-center text-muted">Không tìm thấy trạm nào trên bản đồ</div>
          ) : (
            <StationMap stations={filtered} />
          )
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((s) => {
              const avail = s.available !== undefined ? s.available : (s.slots?.filter((sl: any) => sl.status === "AVAILABLE").length || 0);
              const total = s.total !== undefined ? s.total : (s.slots?.length || 0);
              const isAvailable = avail > 0;
              const maxPower = Math.max(...(s.slots?.map((sl: any) => sl.powerKw) || [0]));

              return (
                <div
                  key={s.id}
                  className="card card-hover volt-line overflow-hidden flex flex-col justify-between group"
                >
                  <div>
                    {/* Header Image or Gradient Banner */}
                    <div className="relative h-44 overflow-hidden bg-slate-200 dark:bg-slate-800">
                      {s.thumbnailUrl ? (
                        <img
                          src={s.thumbnailUrl}
                          alt={s.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                          loading="lazy"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-emerald-600 via-teal-700 to-cyan-800 flex items-center justify-center text-white">
                          <Icon name="bolt" className="w-14 h-14 opacity-40" />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent"></div>

                      {/* Top Badges */}
                      <div className="absolute top-3 left-3 right-3 flex items-center justify-between">
                        <span className="px-2.5 py-1 rounded-md text-[11px] font-bold tracking-wide uppercase bg-black/60 backdrop-blur-md text-white border border-white/20">
                          {s.brand || "V-GREEN"}
                        </span>
                        <span
                          className={`px-2.5 py-1 rounded-md text-xs font-bold shadow-lg ${
                            isAvailable
                              ? "bg-emerald-500 text-white"
                              : "bg-rose-500 text-white"
                          }`}
                        >
                          {isAvailable ? `● Còn ${avail}/${total} trụ` : "● Hết trụ"}
                        </span>
                      </div>

                      {/* Bottom Banner Info */}
                      <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between text-white">
                        <div>
                          {maxPower > 0 && (
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-cyan-500/80 backdrop-blur text-white">
                              ⚡ Tối đa {maxPower} kW
                            </span>
                          )}
                        </div>
                        {view === "near" && s.distance !== undefined && (
                          <span className="text-xs font-bold bg-black/70 backdrop-blur px-2 py-0.5 rounded text-emerald-300 flex items-center gap-1">
                            <Icon name="mappin" className="w-3 h-3" />
                            {s.distance.toFixed(1)} km
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Card Body */}
                    <div className="p-4 space-y-3">
                      <div>
                        <h3 className="font-bold text-base font-display group-hover:text-emerald-600 transition line-clamp-1">
                          {s.name}
                        </h3>
                        <p className="text-xs text-muted flex items-start gap-1 mt-1 line-clamp-2">
                          <Icon name="mappin" className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-600" />
                          <span>{s.address}</span>
                        </p>
                      </div>

                      {/* Rating & Hours */}
                      <div className="flex items-center justify-between text-xs pt-1 border-t" style={{ borderColor: "var(--border)" }}>
                        <div className="flex items-center gap-1.5">
                          {(s.rating || 0) > 0 ? (
                            <span className="font-bold text-amber-500 flex items-center gap-0.5">
                              ★ {s.rating.toFixed(1)}
                            </span>
                          ) : (
                            <span className="text-muted">Chưa có đánh giá</span>
                          )}
                          {s.reviewCount > 0 && <span className="text-muted">({s.reviewCount})</span>}
                        </div>
                        <span className="text-muted flex items-center gap-1">
                          <Icon name="clock" className="w-3 h-3" />
                          {s.openHours || "24/7 Mở cửa"}
                        </span>
                      </div>

                      {/* Connectors Chips */}
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {Array.from(new Set(s.slots?.map((sl: any) => sl.connectorType) || [])).slice(0, 3).map((c: any) => (
                          <span key={c} className="badge-slate text-[10px]">
                            {c}
                          </span>
                        ))}
                        {Array.from(new Set(s.slots?.map((sl: any) => `${sl.powerKw}kW`) || [])).slice(0, 3).map((p: any) => (
                          <span key={p} className="badge-cyan text-[10px]">
                            {p}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Card Footer Actions */}
                  <div className="p-4 pt-0">
                    <Link
                      href={`/stations/${s.id}`}
                      className="btn-primary w-full text-xs font-bold !py-2.5 justify-center"
                    >
                      <span>Xem trụ & Đặt chỗ</span>
                      <Icon name="arrowright" className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}

            {filtered.length === 0 && (
              <div className="card p-12 text-center col-span-full space-y-3">
                <Icon name="search" className="w-10 h-10 mx-auto text-muted" />
                <p className="font-bold text-base">Không tìm thấy trạm sạc phù hợp</p>
                <p className="text-xs text-muted max-w-sm mx-auto">
                  Hãy thử thay đổi từ khóa tìm kiếm hoặc điều chỉnh lại các tiêu chí bộ lọc của bạn.
                </p>
                <button onClick={resetFilters} className="btn-secondary text-xs">
                  Xóa bộ lọc
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
