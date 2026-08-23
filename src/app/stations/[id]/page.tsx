"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import { Icon, BoltMark } from "@/components/ui/Icon";

export default function StationDetailPage() {
  const params = useParams();
  const [station, setStation] = useState<any>(null);
  const [reviews, setReviews] = useState<any[]>([]);
  const [hasCompletedSession, setHasCompletedSession] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewError, setReviewError] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  async function load() {
    try {
      const [sRes, rRes, sessRes] = await Promise.all([
        fetch(`/api/stations/${params.id}`).then((r) => r.json()),
        fetch(`/api/stations/${params.id}/reviews`).then((r) => r.json()),
        fetch("/api/sessions").then((r) => r.json()).catch(() => []),
      ]);
      setStation(sRes);
      setReviews(Array.isArray(rRes) ? rRes : []);
      const has =
        Array.isArray(sessRes) &&
        sessRes.some(
          (s: any) => s.status === "COMPLETED" && s.slot?.station?.name === sRes?.name
        );
      setHasCompletedSession(has);
    } catch {}
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, [params.id]);

  async function submitReview() {
    setReviewError("");
    setSubmittingReview(true);
    try {
      const res = await fetch(`/api/stations/${params.id}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating: reviewRating, comment: reviewComment }),
      });
      const d = await res.json();
      if (!res.ok) {
        setReviewError(d.error || "Lỗi gửi đánh giá");
        setSubmittingReview(false);
        return;
      }
      setShowReviewForm(false);
      setReviewComment("");
      setReviewRating(5);
      load();
    } catch {
      setReviewError("Không thể kết nối đến máy chủ");
    }
    setSubmittingReview(false);
  }

  if (loading) {
    return (
      <AppShell>
        <div className="max-w-5xl mx-auto py-16 text-center space-y-3">
          <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="text-sm text-muted">Đang tải thông tin trạm sạc...</p>
        </div>
      </AppShell>
    );
  }

  if (!station || station.error) {
    return (
      <AppShell>
        <div className="max-w-md mx-auto py-16 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-rose-500/10 text-rose-500 flex items-center justify-center mx-auto">
            <Icon name="x" className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-bold font-display">Không tìm thấy trạm sạc</h2>
          <p className="text-xs text-muted">Trạm sạc này có thể đã ngừng hoạt động hoặc đường dẫn không chính xác.</p>
          <Link href="/stations" className="btn-secondary text-xs">
            ← Quay lại bản đồ
          </Link>
        </div>
      </AppShell>
    );
  }

  const avail = station.slots?.filter((s: any) => s.status === "AVAILABLE").length || 0;
  const total = station.slots?.length || 0;
  const isAvailable = avail > 0;

  return (
    <AppShell title={station.name}>
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Navigation Breadcrumb */}
        <div className="flex items-center justify-between">
          <Link
            href="/stations"
            className="text-xs font-semibold text-muted hover:text-emerald-600 transition flex items-center gap-1.5"
          >
            <Icon name="arrowleft" className="w-3.5 h-3.5" />
            <span>Danh sách trạm sạc</span>
          </Link>
          <span className="text-xs text-muted font-mono">ID: #{station.id?.slice(-6).toUpperCase()}</span>
        </div>

        {/* Hero Station Banner */}
        <div className="card volt-line overflow-hidden border-2 shadow-xl">
          <div className="relative h-64 sm:h-80 overflow-hidden bg-slate-200 dark:bg-slate-800">
            {station.thumbnailUrl || station.imageUrl ? (
              <img
                src={station.thumbnailUrl || station.imageUrl}
                alt={station.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-emerald-600 via-teal-700 to-cyan-800 flex items-center justify-center text-white">
                <BoltMark className="w-20 h-20 opacity-30" />
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent"></div>

            {/* Top Badges */}
            <div className="absolute top-4 left-4 right-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="px-3 py-1 rounded-lg text-xs font-bold uppercase bg-black/60 backdrop-blur-md text-white border border-white/20">
                  {station.brand || "V-GREEN"}
                </span>
                {station.isPremium && (
                  <span className="bg-gradient-to-r from-amber-400 to-pink-500 text-white text-xs font-bold px-3 py-1 rounded-lg shadow-lg">
                    ⭐ Premium Station
                  </span>
                )}
              </div>

              <div
                className={`px-3 py-1.5 rounded-xl text-xs font-bold shadow-lg backdrop-blur-md ${
                  isAvailable
                    ? "bg-emerald-500/90 text-white"
                    : "bg-rose-500/90 text-white"
                }`}
              >
                {isAvailable ? `● Còn ${avail}/${total} trụ sạc` : "● Hết trụ trống"}
              </div>
            </div>

            {/* Bottom Title & Address */}
            <div className="absolute bottom-4 left-4 right-4 text-white space-y-1">
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold font-display drop-shadow-md">
                {station.name}
              </h1>
              <p className="text-xs sm:text-sm drop-shadow text-emerald-100 flex items-center gap-1.5">
                <Icon name="mappin" className="w-4 h-4 shrink-0 text-emerald-400" />
                <span>{station.address}, {station.city}</span>
              </p>
            </div>
          </div>

          {/* Station Details Bar */}
          <div className="p-6 space-y-5">
            {station.description && (
              <p className="text-sm text-muted leading-relaxed">{station.description}</p>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-2xl border" style={{ background: "var(--surface-2)", borderColor: "var(--border)" }}>
              <div>
                <p className="text-[10px] uppercase font-bold text-muted tracking-wider">Giờ mở cửa</p>
                <p className="text-sm font-bold font-display mt-0.5">{station.openHours || "24/7 Mở cửa"}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase font-bold text-muted tracking-wider">Đánh giá cộng đồng</p>
                <p className="text-sm font-bold text-amber-500 font-display mt-0.5 flex items-center gap-1">
                  ★ {(station.rating || 5.0).toFixed(1)}{" "}
                  <span className="text-xs text-muted font-normal">({station.reviewCount || reviews.length} lượt)</span>
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase font-bold text-muted tracking-wider">Đường dây nóng</p>
                <p className="text-sm font-bold font-display mt-0.5">
                  {station.phone ? (
                    <a href={`tel:${station.phone}`} className="text-emerald-600 hover:underline">
                      {station.phone}
                    </a>
                  ) : (
                    "1900 23 23 89"
                  )}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase font-bold text-muted tracking-wider">Biểu giá điện</p>
                <p className="text-sm font-bold text-emerald-600 font-mono mt-0.5">~3.858 ₫/kWh</p>
              </div>
            </div>

            {/* Amenities Badges */}
            {station.amenities && (
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-muted">Tiện ích tại trạm sạc</p>
                <div className="flex flex-wrap gap-2">
                  {station.amenities.split(",").filter(Boolean).map((a: string) => {
                    const tag = a.trim().toLowerCase();
                    return (
                      <span key={tag} className="badge-cyan text-xs !py-1 !px-2.5">
                        ⚡ {tag.toUpperCase()}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Charger Slots Bay */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold font-display">Danh sách Trụ sạc ({total})</h2>
              <p className="text-xs text-muted">Chọn trụ sạc phù hợp với cổng kết nối xe của bạn</p>
            </div>
            <span className="badge-emerald text-xs">
              {avail} trụ sẵn sàng
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {station.slots?.map((slot: any) => {
              const isAvail = slot.status === "AVAILABLE";
              const isOccupied = slot.status === "OCCUPIED" || slot.status === "CHARGING";
              const isMaint = slot.status === "MAINTENANCE";
              const isFastDC = slot.powerKw >= 50;

              return (
                <div
                  key={slot.id}
                  className={`card p-5 flex flex-col justify-between transition-all relative overflow-hidden ${
                    isAvail
                      ? "border-emerald-500/40 shadow-sm hover:shadow-md hover:border-emerald-500"
                      : "opacity-75 bg-slate-50 dark:bg-slate-900/50"
                  }`}
                >
                  {isAvail && (
                    <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-emerald-400 to-teal-500"></div>
                  )}

                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="font-extrabold text-base font-display">
                        Trụ {slot.slotNumber}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          isAvail
                            ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800"
                            : isOccupied
                            ? "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300 border border-amber-300"
                            : "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                        }`}
                      >
                        {isAvail ? "● Sẵn sàng" : isOccupied ? "● Đang sạc" : "● Bảo trì"}
                      </span>
                    </div>

                    <div className="space-y-2 mb-4 p-3 rounded-xl" style={{ background: "var(--surface-2)" }}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted">Chuẩn sạc:</span>
                        <span className="font-bold text-slate-800 dark:text-slate-200">{slot.connectorType}</span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted">Công suất:</span>
                        <span className="font-bold font-mono text-emerald-600 dark:text-emerald-400">
                          {slot.powerKw} kW
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted">Phân loại:</span>
                        <span className="font-semibold text-[10px] uppercase text-cyan-600">
                          {isFastDC ? "DC Sạc nhanh" : "AC Tiêu chuẩn"}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div>
                    {isAvail ? (
                      <Link
                        href={`/reservations/new?slotId=${slot.id}&stationName=${encodeURIComponent(station.name)}`}
                        className="btn-primary w-full text-xs font-bold !py-2 justify-center"
                      >
                        <Icon name="calendar" className="w-3.5 h-3.5" />
                        <span>Đặt chỗ trụ này</span>
                      </Link>
                    ) : (
                      <button disabled className="btn-secondary w-full text-xs opacity-50 cursor-not-allowed justify-center !py-2">
                        <span>Đang bận</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Reviews & Feedback Section */}
        <div className="card p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold font-display">Đánh giá từ khách hàng ({reviews.length})</h2>
              <p className="text-xs text-muted">Những nhận xét thực tế từ người dùng đã hoàn thành phiên sạc</p>
            </div>

            {hasCompletedSession ? (
              <button
                onClick={() => setShowReviewForm(!showReviewForm)}
                className="btn-secondary text-xs font-bold self-start sm:self-auto"
              >
                <Icon name="star" className="w-3.5 h-3.5 text-amber-500" />
                <span>{showReviewForm ? "Đóng biểu mẫu" : "Viết đánh giá"}</span>
              </button>
            ) : (
              <span className="text-xs text-muted italic bg-slate-100 dark:bg-slate-800 px-3 py-1.5 rounded-lg border">
                🔒 Cần hoàn thành phiên sạc để gửi đánh giá
              </span>
            )}
          </div>

          {/* Review Form Drawer */}
          {showReviewForm && (
            <div className="p-5 rounded-2xl border space-y-4 animate-fadeIn" style={{ background: "var(--surface-2)", borderColor: "var(--border)" }}>
              <h3 className="font-bold text-sm">Gửi đánh giá trải nghiệm sạc xe</h3>

              {reviewError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                  <Icon name="warning" className="w-4 h-4" />
                  <span>{reviewError}</span>
                </div>
              )}

              <div>
                <label className="label">Chấm điểm sao</label>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setReviewRating(star)}
                      className={`text-2xl transition-transform hover:scale-125 ${
                        star <= reviewRating ? "text-amber-400" : "text-slate-300 dark:text-slate-600"
                      }`}
                    >
                      ★
                    </button>
                  ))}
                  <span className="text-xs font-bold ml-2 text-amber-500">{reviewRating} / 5 Sao</span>
                </div>
              </div>

              <div>
                <label className="label">Nhận xét chi tiết</label>
                <textarea
                  rows={3}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Chia sẻ về tốc độ sạc, tình trạng trụ, sự thuận tiện tại trạm..."
                  className="input"
                ></textarea>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={submitReview}
                  disabled={submittingReview}
                  className="btn-primary text-xs font-bold"
                >
                  {submittingReview ? "Đang gửi..." : "Gửi đánh giá xác thực"}
                </button>
                <button
                  onClick={() => setShowReviewForm(false)}
                  className="btn-secondary text-xs"
                >
                  Hủy
                </button>
              </div>
            </div>
          )}

          {/* Reviews List */}
          {reviews.length === 0 ? (
            <div className="py-8 text-center text-muted space-y-2">
              <Icon name="star" className="w-8 h-8 mx-auto opacity-40 text-amber-500" />
              <p className="text-sm font-semibold">Chưa có đánh giá nào cho trạm này</p>
              <p className="text-xs text-muted">Hãy là người đầu tiên trải nghiệm và chia sẻ nhận xét!</p>
            </div>
          ) : (
            <div className="divide-y" style={{ borderColor: "var(--border)" }}>
              {reviews.map((r) => (
                <div key={r.id} className="py-4 space-y-2 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center text-white font-bold text-xs shadow-sm">
                        {r.user?.name?.[0]?.toUpperCase() || "U"}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-bold text-sm">{r.user?.name || "Khách hàng"}</p>
                          {r.verified && (
                            <span className="badge-emerald text-[10px] !py-0.5">
                              ✓ Đã sạc tại trạm
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-muted">
                          {new Date(r.createdAt).toLocaleDateString("vi-VN", {
                            day: "numeric",
                            month: "long",
                            year: "numeric",
                          })}
                        </p>
                      </div>
                    </div>

                    <div className="text-amber-400 text-sm tracking-widest font-mono">
                      {"★".repeat(r.rating)}
                      {"☆".repeat(5 - r.rating)}
                    </div>
                  </div>

                  {r.comment && (
                    <p className="text-sm text-slate-700 dark:text-slate-300 pl-12 leading-relaxed">
                      {r.comment}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
