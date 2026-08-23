"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import { Icon } from "@/components/ui/Icon";

export default function VouchersPage() {
  const [vouchers, setVouchers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState("");

  async function load() {
    try {
      const res = await fetch("/api/vouchers");
      const d = await res.json();
      setVouchers(Array.isArray(d) ? d : []);
    } catch {}
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  function copy(code: string) {
    navigator.clipboard.writeText(code);
    setCopied(code);
    setTimeout(() => setCopied(""), 2000);
  }

  return (
    <AppShell title="Mã giảm giá (Vouchers)">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header Title */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold font-display tracking-tight flex items-center gap-2.5">
              <Icon name="ticket" className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
              <span>Kho Mã giảm giá & Ưu đãi</span>
            </h2>
            <p className="text-xs sm:text-sm text-muted mt-0.5">
              Áp dụng mã ưu đãi khi thanh toán hóa đơn sạc xe để nhận chiết khấu
            </p>
          </div>
          <Link href="/loyalty" className="btn-secondary text-xs font-bold self-start sm:self-auto">
            <Icon name="star" className="w-3.5 h-3.5 text-amber-500" />
            <span>Đổi điểm lấy Voucher</span>
          </Link>
        </div>

        {/* Vouchers Grid */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="skeleton h-48 rounded-2xl"></div>
            ))}
          </div>
        ) : vouchers.length === 0 ? (
          <div className="card p-12 text-center space-y-3">
            <Icon name="ticket" className="w-12 h-12 mx-auto text-muted opacity-40" />
            <p className="font-bold text-base">Hiện chưa có voucher nào mở công khai</p>
            <p className="text-xs text-muted max-w-sm mx-auto">
              Hãy kiểm tra lại trong các dịp khuyến mãi hoặc tích điểm sạc để đổi mã giảm giá đặc quyền!
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {vouchers.map((v) => {
              const expDays = Math.max(
                0,
                Math.floor((new Date(v.validUntil).getTime() - Date.now()) / 86400000)
              );
              const isPercent = v.type === "PERCENT";

              return (
                <div
                  key={v.id}
                  className="card volt-line p-6 relative overflow-hidden border-2 shadow-lg hover:shadow-xl transition-all flex flex-col justify-between"
                  style={{
                    background: "var(--card-bg)",
                    borderColor: "var(--border)"
                  }}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 via-orange-500 to-rose-500 flex items-center justify-center text-white shadow-md">
                          <Icon name="ticket" className="w-5 h-5" />
                        </div>
                        <div>
                          <h3 className="font-bold text-base font-display">{v.name}</h3>
                          <p className="text-[11px] text-muted line-clamp-1">{v.description}</p>
                        </div>
                      </div>

                      <span className="badge-amber font-mono font-bold text-xs !py-1 !px-2.5 shrink-0">
                        {isPercent ? `GIẢM ${v.value}%` : `GIẢM ${(v.value / 1000).toLocaleString("vi-VN")}K ₫`}
                      </span>
                    </div>

                    {/* Voucher Code Box */}
                    <div
                      className="p-3 rounded-xl border border-dashed flex items-center justify-between"
                      style={{
                        background: "var(--surface-2)",
                        borderColor: "var(--border-strong)"
                      }}
                    >
                      <div className="space-y-0.5">
                        <p className="text-[10px] uppercase font-bold text-muted tracking-wider">Mã khuyến mãi</p>
                        <code className="text-base font-black font-mono tracking-widest text-emerald-600 dark:text-emerald-400">
                          {v.code}
                        </code>
                      </div>

                      <button
                        onClick={() => copy(v.code)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                          copied === v.code
                            ? "bg-emerald-500 text-white shadow-sm"
                            : "bg-slate-200 dark:bg-slate-700 hover:bg-emerald-500 hover:text-white"
                        }`}
                      >
                        {copied === v.code ? (
                          <>
                            <Icon name="check" className="w-3.5 h-3.5" />
                            <span>Đã sao chép</span>
                          </>
                        ) : (
                          <>
                            <Icon name="share" className="w-3.5 h-3.5" />
                            <span>Sao chép mã</span>
                          </>
                        )}
                      </button>
                    </div>

                    {/* Terms Checklist */}
                    <div className="space-y-1 text-xs text-muted pt-1">
                      {v.minAmount > 0 && (
                        <p className="flex items-center gap-1.5">
                          <Icon name="check" className="w-3 h-3 text-emerald-500 shrink-0" />
                          <span>Áp dụng cho đơn từ {v.minAmount.toLocaleString("vi-VN")} ₫</span>
                        </p>
                      )}
                      {v.maxDiscount && (
                        <p className="flex items-center gap-1.5">
                          <Icon name="check" className="w-3 h-3 text-emerald-500 shrink-0" />
                          <span>Mức giảm tối đa: {v.maxDiscount.toLocaleString("vi-VN")} ₫</span>
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Card Footer Status */}
                  <div className="flex items-center justify-between text-xs pt-3 mt-3 border-t font-medium" style={{ borderColor: "var(--border)" }}>
                    <span className="text-muted flex items-center gap-1">
                      <Icon name="clock" className="w-3.5 h-3.5" />
                      {expDays > 0 ? `Còn hiệu lực ${expDays} ngày` : "Hết hạn trong hôm nay"}
                    </span>

                    {v.usageLimit && (
                      <span className="text-emerald-600 font-mono text-[11px]">
                        Còn {Math.max(0, v.usageLimit - v.usedCount)} lượt dùng
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
