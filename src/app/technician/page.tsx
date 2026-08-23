"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import { Icon } from "@/components/ui/Icon";

export default function TechnicianDashboard() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    try {
      const [tickets, stations] = await Promise.all([
        fetch("/api/maintenance").then((r) => r.json()),
        fetch("/api/stations/live").then((r) => r.json()),
      ]);
      const user = JSON.parse(localStorage.getItem("user") || "{}");
      const myTickets = Array.isArray(tickets)
        ? tickets.filter((t: any) => t.assignedToId === user.id)
        : [];
      const open = myTickets.filter((t: any) => t.status === "OPEN");
      const inProgress = myTickets.filter((t: any) => t.status === "IN_PROGRESS");
      const resolved = myTickets.filter((t: any) => t.status === "RESOLVED");
      const critical = myTickets.filter(
        (t: any) => t.priority === "CRITICAL" && t.status !== "RESOLVED"
      );
      const stationsWithMaint = Array.isArray(stations)
        ? stations.filter((s: any) => (s.maintenance || 0) > 0)
        : [];
      setData({ myTickets, open, inProgress, resolved, critical, stationsWithMaint });
    } catch {}
    setLoading(false);
  }

  useEffect(() => {
    load();
    const interval = setInterval(load, 20000);
    return () => clearInterval(interval);
  }, []);

  if (loading || !data) {
    return (
      <AppShell title="Điều phối Kỹ thuật">
        <div className="max-w-5xl mx-auto py-16 text-center space-y-3">
          <div className="w-12 h-12 border-4 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="text-sm text-muted">Đang tải trung tâm điều phối kỹ thuật...</p>
        </div>
      </AppShell>
    );
  }

  const user = JSON.parse(localStorage.getItem("user") || "{}");

  return (
    <AppShell title="Trung tâm Điều phối Kỹ thuật">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header Title */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold font-display tracking-tight flex items-center gap-2.5">
              <span>Xin chào, {user.name?.split(" ")[0] || "Kỹ thuật viên"}</span>
              <span className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-600 flex items-center justify-center">
                <Icon name="wrench" className="w-5 h-5" />
              </span>
            </h2>
            <p className="text-xs sm:text-sm text-muted mt-0.5">
              Bạn có <strong>{data.open.length + data.inProgress.length} phiếu sự cố</strong> đang chờ tiếp nhận & xử lý thực địa
            </p>
          </div>

          <Link href="/admin/maintenance" className="btn-primary text-xs font-bold self-start sm:self-auto !bg-amber-600 hover:!bg-amber-700">
            <Icon name="wrench" className="w-3.5 h-3.5" />
            <span>Mở bảng Ticket bảo trì</span>
          </Link>
        </div>

        {/* CRITICAL TICKETS ALERT BANNER */}
        {data.critical.length > 0 && (
          <div
            className="rounded-3xl p-6 text-white shadow-2xl relative overflow-hidden border-2 border-rose-400 animate-pulse-glow"
            style={{
              background: "linear-gradient(135deg, #b91c1c 0%, #c2410c 50%, #d97706 100%)"
            }}
          >
            <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center text-white text-2xl shadow-lg">
                  🚨
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded bg-white/20 text-rose-100">
                    Mức độ nghiêm trọng: Khẩn cấp
                  </span>
                  <h3 className="text-xl font-bold font-display mt-1">
                    {data.critical.length} Ticket bảo trì mức CRITICAL
                  </h3>
                  <p className="text-xs text-rose-100/90">
                    Trụ sạc gặp sự cố phần cứng hoặc ngắt kết nối quá 15 phút cần kiểm tra ngay.
                  </p>
                </div>
              </div>

              <Link
                href="/admin/maintenance"
                className="btn-secondary !bg-white !text-rose-700 !font-bold text-xs !py-2.5 justify-center shadow-lg hover:!bg-rose-50 transition shrink-0"
              >
                <span>Xử lý ngay →</span>
              </Link>
            </div>
          </div>
        )}

        {/* TICKET STATUS TILES */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          <div className="card volt-line p-5 space-y-1 border-2" style={{ borderColor: "var(--border)" }}>
            <p className="text-[10px] uppercase font-bold text-amber-600 dark:text-amber-400 tracking-wider">Phiếu mới mở</p>
            <p className="text-3xl font-black font-display text-amber-600">{data.open.length}</p>
            <p className="text-[11px] text-muted">Chờ phân công & tiếp nhận</p>
          </div>

          <div className="card volt-line p-5 space-y-1 border-2" style={{ borderColor: "var(--border)" }}>
            <p className="text-[10px] uppercase font-bold text-cyan-600 dark:text-cyan-400 tracking-wider">Đang sửa chữa</p>
            <p className="text-3xl font-black font-display text-cyan-600">{data.inProgress.length}</p>
            <p className="text-[11px] text-muted">Kỹ thuật viên tại hiện trường</p>
          </div>

          <div className="card volt-line p-5 space-y-1 border-2" style={{ borderColor: "var(--border)" }}>
            <p className="text-[10px] uppercase font-bold text-emerald-600 dark:text-emerald-400 tracking-wider">Đã hoàn tất</p>
            <p className="text-3xl font-black font-display text-emerald-600">{data.resolved.length}</p>
            <p className="text-[11px] text-muted">Trụ sạc đã online trở lại</p>
          </div>

          <div className="card volt-line p-5 space-y-1 border-2" style={{ borderColor: "var(--border)" }}>
            <p className="text-[10px] uppercase font-bold text-rose-600 dark:text-rose-400 tracking-wider">Sự cố Critical</p>
            <p className="text-3xl font-black font-display text-rose-600">{data.critical.length}</p>
            <p className="text-[11px] text-muted">Cần khắc phục trong 2h</p>
          </div>
        </div>

        {/* WORK QUEUE & ASSIGNED JOBS */}
        <div className="card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-base font-display flex items-center gap-2">
              <Icon name="clipboard" className="w-5 h-5 text-amber-500" />
              <span>Danh sách công việc phân công cho bạn</span>
            </h3>
            <Link href="/admin/maintenance" className="text-xs font-bold text-amber-600 hover:underline">
              Xem toàn bộ bảng việc →
            </Link>
          </div>

          {data.open.length === 0 && data.inProgress.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center mx-auto">
                <Icon name="check" className="w-6 h-6" />
              </div>
              <p className="font-bold text-sm">Toàn bộ ticket được phân công đã hoàn thành!</p>
              <p className="text-xs text-muted">Tất cả trụ sạc trong khu vực của bạn đang hoạt động ổn định.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {[...data.inProgress, ...data.open].slice(0, 6).map((t: any) => {
                const isCrit = t.priority === "CRITICAL";
                const isHigh = t.priority === "HIGH";
                const isProgress = t.status === "IN_PROGRESS";

                return (
                  <Link
                    key={t.id}
                    href="/admin/maintenance"
                    className="p-4 rounded-2xl border flex items-center justify-between gap-4 hover:border-amber-500 transition group"
                    style={{ background: "var(--surface-2)", borderColor: "var(--border)" }}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            isCrit ? "bg-rose-500 animate-pulse" : isHigh ? "bg-orange-500" : "bg-amber-400"
                          }`}
                        ></span>
                        <h4 className="font-bold text-sm group-hover:text-amber-600 transition truncate">
                          {t.title}
                        </h4>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                            isProgress ? "bg-cyan-100 text-cyan-700 dark:bg-cyan-950 dark:text-cyan-300" : "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300"
                          }`}
                        >
                          {isProgress ? "Đang xử lý" : "Chờ tiếp nhận"}
                        </span>
                      </div>

                      <p className="text-xs text-muted flex items-center gap-2">
                        <span className="flex items-center gap-1">
                          <Icon name="mappin" className="w-3.5 h-3.5 text-emerald-600" />
                          {t.station?.name || "Trạm sạc V-GREEN"}
                        </span>
                        <span>•</span>
                        <span className="font-mono text-[11px] text-muted">
                          {new Date(t.createdAt).toLocaleDateString("vi-VN")}
                        </span>
                      </p>
                    </div>

                    <Icon name="chevronright" className="w-4 h-4 text-muted group-hover:text-amber-600 transition shrink-0" />
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {/* STATIONS WITH HARDWARE ISSUES */}
        {data.stationsWithMaint.length > 0 && (
          <div className="card p-6 space-y-4">
            <h3 className="font-bold text-base font-display flex items-center gap-2">
              <Icon name="building" className="w-5 h-5 text-amber-500" />
              <span>Trạm có trụ đang ngắt bảo trì ({data.stationsWithMaint.length})</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {data.stationsWithMaint.slice(0, 4).map((s: any) => (
                <Link
                  key={s.id}
                  href={`/stations/${s.id}`}
                  className="p-3.5 rounded-2xl border flex items-center justify-between gap-3 hover:border-amber-500 transition"
                  style={{ background: "var(--surface-2)", borderColor: "var(--border)" }}
                >
                  <div className="space-y-0.5 min-w-0">
                    <p className="font-bold text-sm truncate">{s.name}</p>
                    <p className="text-xs text-rose-600 dark:text-rose-400 font-semibold flex items-center gap-1">
                      <span>● {s.maintenance} trụ cần sửa</span>
                      <span className="text-muted font-normal">• Còn {s.available}/{s.total} trụ online</span>
                    </p>
                  </div>

                  <span className="btn-secondary !py-1 !px-2.5 text-xs font-bold shrink-0">
                    Kiểm tra
                  </span>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
