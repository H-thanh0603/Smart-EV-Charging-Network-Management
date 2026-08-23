"use client";
import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import AppShell from "@/components/AppShell";
import { Icon } from "@/components/ui/Icon";

const DAYS = ["Chủ nhật", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"];

function NewReservationForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const slotId = searchParams.get("slotId") || "";
  const stationName = searchParams.get("stationName") || "";
  const [mode, setMode] = useState<"single" | "recurring">("single");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [days, setDays] = useState<number[]>([1, 3, 5]);
  const [startHour, setStartHour] = useState(8);
  const [endHour, setEndHour] = useState(10);
  const [endDate, setEndDate] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const now = new Date();
    now.setMinutes(Math.ceil(now.getMinutes() / 30) * 30, 0, 0);
    const end = new Date(now.getTime() + 60 * 60 * 1000);
    setStartTime(now.toISOString().slice(0, 16));
    setEndTime(end.toISOString().slice(0, 16));
    const ed = new Date(now.getTime() + 28 * 86400000);
    setEndDate(ed.toISOString().slice(0, 10));
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      if (mode === "single") {
        const res = await fetch("/api/reservations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ slotId, startTime, endTime }),
        });
        const d = await res.json();
        setLoading(false);
        if (!res.ok) {
          setError(d.error || "Không thể đặt chỗ");
          return;
        }
      } else {
        if (days.length === 0) {
          setError("Vui lòng chọn ít nhất 1 ngày trong tuần");
          setLoading(false);
          return;
        }
        const res = await fetch("/api/reservations/recurring", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            slotId,
            daysOfWeek: days.join(","),
            startHour,
            endHour,
            startDate: new Date().toISOString(),
            endDate: endDate ? new Date(endDate).toISOString() : null,
          }),
        });
        const d = await res.json();
        setLoading(false);
        if (!res.ok) {
          setError(d.error || "Lỗi tạo lịch định kỳ");
          return;
        }
      }
      router.push("/reservations");
    } catch {
      setError("Lỗi kết nối máy chủ");
      setLoading(false);
    }
  }

  return (
    <AppShell title="Đặt lịch sạc xe">
      <div className="max-w-xl mx-auto space-y-6">
        {/* Header Destination Banner */}
        <div className="card volt-line p-5 bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-950/40 dark:to-teal-950/20 border-2 border-emerald-500/20">
          <p className="text-[10px] text-emerald-700 dark:text-emerald-300 font-bold uppercase tracking-wider">
            Đặt giữ chỗ trước tại
          </p>
          <h3 className="text-xl font-extrabold font-display text-slate-800 dark:text-slate-100 mt-1 flex items-center gap-2">
            <Icon name="mappin" className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>{stationName || "Trạm sạc V-GREEN"}</span>
          </h3>
        </div>

        {/* Booking Form Card */}
        <div className="card p-6 sm:p-7 space-y-5">
          {/* Mode Switcher */}
          <div className="flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border">
            <button
              type="button"
              onClick={() => setMode("single")}
              className={`flex-1 py-2 rounded-lg text-xs font-bold transition ${
                mode === "single"
                  ? "bg-white dark:bg-slate-700 text-slate-800 dark:text-white shadow-sm"
                  : "text-muted"
              }`}
            >
              Đặt chỗ 1 lần
            </button>
            <button
              type="button"
              onClick={() => setMode("recurring")}
              className={`flex-1 py-2 rounded-lg text-xs font-bold transition ${
                mode === "recurring"
                  ? "bg-white dark:bg-slate-700 text-slate-800 dark:text-white shadow-sm"
                  : "text-muted"
              }`}
            >
              🔁 Lịch sạc định kỳ
            </button>
          </div>

          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <Icon name="warning" className="w-4 h-4" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "single" ? (
              <div className="space-y-4">
                <div>
                  <label className="label">Thời gian bắt đầu sạc</label>
                  <input
                    type="datetime-local"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="input font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="label">Thời gian dự kiến kết thúc</label>
                  <input
                    type="datetime-local"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="input font-mono"
                    required
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="label">Chọn các ngày sạc trong tuần</label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {DAYS.map((d, i) => {
                      const isChecked = days.includes(i);
                      return (
                        <button
                          key={i}
                          type="button"
                          onClick={() =>
                            setDays(isChecked ? days.filter((x) => x !== i) : [...days, i])
                          }
                          className={`p-2.5 rounded-xl text-xs font-bold border transition ${
                            isChecked
                              ? "bg-emerald-500 text-white border-emerald-500 shadow-sm"
                              : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-muted"
                          }`}
                        >
                          {d}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label">Giờ bắt đầu (0-23h)</label>
                    <input
                      type="number"
                      min="0"
                      max="23"
                      value={startHour}
                      onChange={(e) => setStartHour(parseInt(e.target.value))}
                      className="input font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="label">Giờ kết thúc (0-23h)</label>
                    <input
                      type="number"
                      min="0"
                      max="23"
                      value={endHour}
                      onChange={(e) => setEndHour(parseInt(e.target.value))}
                      className="input font-mono font-bold"
                    />
                  </div>
                </div>

                <div>
                  <label className="label">Ngày kết thúc định kỳ (Tùy chọn)</label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="input font-mono"
                  />
                  <p className="text-[11px] text-muted mt-1">
                    Hệ thống sẽ tự động tạo trước lịch hẹn trong vòng 4 tuần tiếp theo.
                  </p>
                </div>
              </div>
            )}

            {/* Expiration Notice */}
            <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
              <Icon name="info" className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                <strong>Quy định giữ chỗ:</strong> Bạn có tối đa <strong>15 phút</strong> sau giờ bắt đầu để quét mã QR check-in tại trụ. Sau 15 phút, hệ thống sẽ tự động hủy đặt chỗ để nhường cho xe khác.
              </span>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-3 pt-2">
              <button
                type="submit"
                disabled={loading}
                className="btn-primary flex-1 !py-3 font-bold text-sm"
              >
                <Icon name="calendar" className="w-4 h-4" />
                <span>{loading ? "Đang xử lý..." : mode === "single" ? "Xác nhận đặt chỗ" : "Tạo lịch sạc định kỳ"}</span>
              </button>
              <button
                type="button"
                onClick={() => router.back()}
                className="btn-secondary !py-3 text-sm"
              >
                Hủy
              </button>
            </div>
          </form>
        </div>
      </div>
    </AppShell>
  );
}

export default function NewReservationPage() {
  return (
    <Suspense>
      <NewReservationForm />
    </Suspense>
  );
}
