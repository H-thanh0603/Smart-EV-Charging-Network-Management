"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import { Icon } from "@/components/ui/Icon";

const LIMIT = 20;

export default function NotificationsPage() {
  const [list, setList] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const pageRef = useRef(1);

  async function load(p = 1, append = false) {
    try {
      const res = await fetch(`/api/notifications?page=${p}&limit=${LIMIT}`);
      const d = await res.json();
      setList((prev) => (append ? [...prev, ...d.items] : d.items || []));
      setTotal(d.total || 0);
      pageRef.current = p;
    } catch {}
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function markRead(id: string) {
    try {
      await fetch(`/api/notifications/${id}/read`, { method: "POST" });
      setList((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    } catch {}
  }

  const fmt = (t: string) =>
    new Date(t).toLocaleString("vi-VN", {
      dateStyle: "short",
      timeStyle: "short",
    });
  const unread = list.filter((n) => !n.read).length;

  return (
    <AppShell title="Trung tâm thông báo">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Header Title */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-extrabold font-display tracking-tight flex items-center gap-2.5">
              <Icon name="bell" className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
              <span>Thông báo & Cảnh báo</span>
            </h2>
            <p className="text-xs sm:text-sm text-muted mt-0.5">
              {unread > 0 ? `Bạn có ${unread} thông báo mới chưa đọc` : "Tất cả thông báo đã được đọc"}
            </p>
          </div>
          {unread > 0 && (
            <span className="badge-emerald text-xs font-bold animate-pulse">
              {unread} tin mới
            </span>
          )}
        </div>

        {/* Notifications List */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="skeleton h-24 rounded-2xl"></div>
            ))}
          </div>
        ) : list.length === 0 ? (
          <div className="card p-12 text-center space-y-3">
            <Icon name="bell" className="w-12 h-12 mx-auto text-muted opacity-40" />
            <p className="font-bold text-base font-display">Không có thông báo mới</p>
            <p className="text-xs text-muted max-w-xs mx-auto">
              Các cập nhật về phiên sạc, nhắc lịch hẹn và khuyến mãi sẽ xuất hiện ở đây.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {list.map((n) => {
              const isUnread = !n.read;
              const isAlert = n.type === "ALERT";
              const isWarning = n.type === "WARNING";

              return (
                <div
                  key={n.id}
                  onClick={() => isUnread && markRead(n.id)}
                  className={`card p-4 sm:p-5 transition-all cursor-pointer border-2 ${
                    isUnread
                      ? "border-emerald-500/40 bg-emerald-50/20 dark:bg-emerald-950/20 shadow-sm"
                      : "opacity-80 hover:opacity-100"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={
                          isAlert ? "badge-red text-[10px]" : isWarning ? "badge-yellow text-[10px]" : "badge-cyan text-[10px]"
                        }
                      >
                        {n.type === "ALERT" ? "Khẩn cấp" : n.type === "WARNING" ? "Cảnh báo" : "Hệ thống"}
                      </span>
                      {isUnread && <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>}
                    </div>
                    <span className="text-[11px] text-muted font-mono">{fmt(n.createdAt)}</span>
                  </div>

                  <h3 className="font-bold text-sm font-display text-slate-900 dark:text-slate-100">
                    {n.title}
                  </h3>
                  <p className="text-xs text-muted mt-1 leading-relaxed">{n.message}</p>

                  {n.link && (
                    <div className="pt-2 mt-2 border-t flex justify-end" style={{ borderColor: "var(--border)" }}>
                      <Link
                        href={n.link}
                        className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1"
                      >
                        <span>Xem chi tiết</span>
                        <Icon name="arrowright" className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  )}
                </div>
              );
            })}

            {list.length < total && (
              <button
                onClick={() => load(pageRef.current + 1, true)}
                className="btn-secondary w-full text-xs font-bold !py-3 justify-center"
              >
                <span>Tải thêm thông báo cũ</span>
                <Icon name="chevrondown" className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
