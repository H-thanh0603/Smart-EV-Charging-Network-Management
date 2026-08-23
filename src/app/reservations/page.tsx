"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import { Icon } from "@/components/ui/Icon";
import { toast } from "@/components/ui/Toaster";

const DAYS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const LIMIT = 20;

export default function ReservationsPage() {
  const router = useRouter();
  const [tab, setTab] = useState<"single" | "recurring">("single");
  const [reservations, setReservations] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [recurring, setRecurring] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [checkinId, setCheckinId] = useState<string | null>(null);
  const pageRef = useRef(1);

  async function load(p = 1, append = false) {
    try {
      const [r1, r2] = await Promise.all([
        fetch(`/api/reservations?page=${p}&limit=${LIMIT}`).then((r) => r.json()),
        append
          ? Promise.resolve(null)
          : fetch("/api/reservations/recurring").then((r) => r.json()).catch(() => []),
      ]);
      setReservations((prev) => (append ? [...prev, ...r1.items] : r1.items || []));
      setTotal(r1.total || 0);
      pageRef.current = p;
      if (r2 !== null) setRecurring(Array.isArray(r2) ? r2 : []);
    } catch {}
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function checkin(id: string) {
    setCheckinId(id);
    try {
      const res = await fetch(`/api/reservations/${id}/checkin`, { method: "POST" });
      const d = await res.json();
      if (!res.ok) {
        toast(d.error || "Không thể check-in", "error");
        setCheckinId(null);
        return;
      }
      toast("Check-in thành công! Phiên sạc đã được kích hoạt", "success");
      router.push("/sessions");
    } catch {
      toast("Lỗi kết nối máy chủ", "error");
      setCheckinId(null);
    }
  }

  async function cancelRecurring(id: string) {
    if (!confirm("Bạn có chắc muốn huỷ lịch định kỳ này? Các lịch hẹn sắp tới sẽ tự động bị huỷ.")) return;
    try {
      await fetch(`/api/reservations/recurring/${id}`, { method: "DELETE" });
      toast("Đã huỷ lịch định kỳ", "success");
      load();
    } catch {
      toast("Lỗi khi huỷ lịch", "error");
    }
  }

  const fmt = (t: string) =>
    new Date(t).toLocaleString("vi-VN", {
      dateStyle: "short",
      timeStyle: "short",
    });

  const upcoming = reservations.filter((r) => r.status === "PENDING" || r.status === "CONFIRMED");
  const past = reservations.filter((r) => r.status !== "PENDING" && r.status !== "CONFIRMED");

  return (
    <AppShell title="Đặt chỗ trạm sạc">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header Title */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold font-display tracking-tight">Lịch đặt chỗ sạc xe</h2>
            <p className="text-xs sm:text-sm text-muted mt-0.5">
              Quản lý các suất giữ chỗ trước tại trạm sạc để không phải chờ đợi
            </p>
          </div>
          <Link href="/stations" className="btn-primary text-xs font-bold self-start sm:self-auto">
            <Icon name="plus" className="w-4 h-4" />
            <span>Đặt chỗ tại trạm mới</span>
          </Link>
        </div>

        {/* Tab switchers */}
        <div className="flex items-center gap-1.5 p-1 rounded-xl border shadow-sm w-fit" style={{ background: "var(--card-bg)", borderColor: "var(--border)" }}>
          <button
            onClick={() => setTab("single")}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
              tab === "single"
                ? "bg-emerald-500 text-white shadow-sm shadow-emerald-500/30"
                : "text-slate-600 dark:text-slate-400 hover:text-emerald-600"
            }`}
          >
            Lịch đặt chỗ ({reservations.length})
          </button>
          <button
            onClick={() => setTab("recurring")}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
              tab === "recurring"
                ? "bg-emerald-500 text-white shadow-sm shadow-emerald-500/30"
                : "text-slate-600 dark:text-slate-400 hover:text-emerald-600"
            }`}
          >
            Lịch sạc định kỳ ({recurring.filter((r) => r.active).length})
          </button>
        </div>

        {/* Main Content Area */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="skeleton h-32"></div>
            ))}
          </div>
        ) : tab === "single" ? (
          <div className="space-y-6">
            {/* UPCOMING RESERVATIONS */}
            {upcoming.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                    Lịch hẹn sắp tới ({upcoming.length})
                  </h3>
                </div>

                <div className="space-y-3">
                  {upcoming.map((r) => (
                    <div
                      key={r.id}
                      className="card volt-line p-5 shadow-lg border-2 border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-base font-display">{r.slot?.station?.name}</h4>
                          <span className="badge-emerald text-[10px]">Trụ {r.slot?.slotNumber}</span>
                          <span className="badge-cyan text-[10px]">{r.slot?.connectorType} • {r.slot?.powerKw}kW</span>
                        </div>

                        <p className="text-xs text-muted flex items-center gap-1.5 font-mono">
                          <Icon name="clock" className="w-3.5 h-3.5 text-emerald-600" />
                          <span>
                            {fmt(r.startTime)} → {fmt(r.endTime)}
                          </span>
                        </p>

                        <p className="text-[11px] text-amber-600 dark:text-amber-400 flex items-center gap-1">
                          <Icon name="info" className="w-3 h-3" />
                          <span>Hệ thống tự huỷ nếu bạn không check-in trong vòng 15 phút sau giờ bắt đầu.</span>
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {r.status === "PENDING" && (
                          <button
                            onClick={() => checkin(r.id)}
                            disabled={checkinId === r.id}
                            className="btn-primary text-xs font-bold !py-2.5 shadow-md shadow-emerald-500/20"
                          >
                            <Icon name="camera" className="w-3.5 h-3.5" />
                            <span>{checkinId === r.id ? "Đang mở khoá..." : "Check-in bắt đầu sạc"}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* PAST RESERVATIONS */}
            {past.length > 0 && (
              <div className="space-y-3 pt-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                  Lịch sử đặt chỗ đã qua ({past.length})
                </h3>

                <div className="space-y-2.5">
                  {past.map((r) => (
                    <div
                      key={r.id}
                      className="card p-4 flex items-center justify-between opacity-80 hover:opacity-100 transition"
                    >
                      <div className="space-y-0.5">
                        <p className="font-bold text-sm">
                          {r.slot?.station?.name} · Trụ {r.slot?.slotNumber}
                        </p>
                        <p className="text-xs text-muted font-mono">{fmt(r.startTime)}</p>
                      </div>

                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                          r.status === "COMPLETED"
                            ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                            : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                        }`}
                      >
                        {r.status === "COMPLETED" ? "Đã hoàn tất" : r.status === "CANCELLED" ? "Đã huỷ" : r.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {reservations.length < total && (
              <button
                onClick={() => load(pageRef.current + 1, true)}
                className="btn-secondary w-full text-xs font-bold !py-2.5 justify-center"
              >
                <span>Tải thêm lịch hẹn cũ</span>
                <Icon name="chevrondown" className="w-4 h-4" />
              </button>
            )}

            {reservations.length === 0 && (
              <div className="card p-12 text-center space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center mx-auto">
                  <Icon name="calendar" className="w-8 h-8" />
                </div>
                <div className="space-y-1">
                  <p className="font-bold text-base font-display">Chưa có lịch đặt sạc nào</p>
                  <p className="text-xs text-muted max-w-sm mx-auto">
                    Đặt lịch trước để đảm bảo luôn có trụ sạc sẵn sàng khi bạn đến trạm.
                  </p>
                </div>
                <Link href="/stations" className="btn-primary text-xs font-bold inline-flex">
                  <span>Khám phá trạm & Đặt chỗ</span>
                </Link>
              </div>
            )}
          </div>
        ) : (
          /* RECURRING RESERVATIONS TAB */
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
              <Icon name="sparkles" className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                Tính năng Lịch định kỳ tự động giữ chỗ cho bạn theo các ngày cố định trong tuần (tạo trước 4 tuần).
              </span>
            </div>

            {recurring.length === 0 ? (
              <div className="card p-12 text-center space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-cyan-500/10 text-cyan-600 flex items-center justify-center mx-auto">
                  <Icon name="refresh" className="w-8 h-8" />
                </div>
                <div className="space-y-1">
                  <p className="font-bold text-base font-display">Chưa có lịch sạc định kỳ</p>
                  <p className="text-xs text-muted max-w-sm mx-auto">
                    Thiết lập lịch sạc định kỳ giúp bạn chủ động thời gian sạc xe hàng ngày mà không cần đặt lại từng lần.
                  </p>
                </div>
                <Link href="/stations" className="btn-primary text-xs font-bold inline-flex">
                  <span>Tạo lịch định kỳ</span>
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {recurring.map((r) => (
                  <div
                    key={r.id}
                    className={`card p-5 space-y-4 transition ${!r.active ? "opacity-60" : ""}`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-base font-display">Lịch sạc lặp lại</h4>
                          <span className={r.active ? "badge-emerald text-[10px]" : "badge-slate text-[10px]"}>
                            {r.active ? "● Đang kích hoạt" : "Đã tạm dừng"}
                          </span>
                        </div>
                        <p className="text-xs text-muted flex items-center gap-1.5 font-mono">
                          <Icon name="clock" className="w-3.5 h-3.5 text-emerald-600" />
                          <span>
                            {String(r.startHour).padStart(2, "0")}:00 → {String(r.endHour).padStart(2, "0")}:00
                          </span>
                        </p>
                      </div>

                      {r.active && (
                        <button
                          onClick={() => cancelRecurring(r.id)}
                          className="text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-800 transition"
                        >
                          Huỷ lịch này
                        </button>
                      )}
                    </div>

                    {/* Day Pills */}
                    <div className="space-y-1.5">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-muted">Các ngày áp dụng</p>
                      <div className="flex gap-1.5 flex-wrap">
                        {DAYS.map((d, i) => {
                          const isSelected = r.daysOfWeek.split(",").includes(i.toString());
                          return (
                            <span
                              key={i}
                              className={`w-8 h-8 flex items-center justify-center rounded-lg text-xs font-bold ${
                                isSelected
                                  ? "bg-emerald-500 text-white shadow-sm"
                                  : "bg-slate-100 dark:bg-slate-800 text-muted"
                              }`}
                            >
                              {d}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
