"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import { Icon } from "@/components/ui/Icon";
import { toast } from "@/components/ui/Toaster";

const LIMIT = 20;

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [showPay, setShowPay] = useState<string | null>(null);
  const [voucherCode, setVoucherCode] = useState("");
  const [voucherInfo, setVoucherInfo] = useState<any>(null);
  const [voucherError, setVoucherError] = useState("");
  const [paying, setPaying] = useState(false);
  const pageRef = useRef(1);

  async function load(p = 1, append = false) {
    try {
      const res = await fetch(`/api/invoices?page=${p}&limit=${LIMIT}`);
      const d = await res.json();
      setInvoices((prev) => (append ? [...prev, ...d.items] : d.items || []));
      setTotal(d.total || 0);
      pageRef.current = p;
    } catch {}
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function checkVoucher(amount: number) {
    setVoucherError("");
    setVoucherInfo(null);
    if (!voucherCode) return;
    try {
      const res = await fetch("/api/vouchers/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: voucherCode, amount }),
      });
      const d = await res.json();
      if (!d.valid) setVoucherError(d.error || "Mã không hợp lệ");
      else setVoucherInfo(d);
    } catch {
      setVoucherError("Không thể kiểm tra mã voucher");
    }
  }

  async function pay(id: string) {
    setPaying(true);
    try {
      const res = await fetch(`/api/invoices/${id}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          method: "wallet",
          voucherCode: voucherInfo ? voucherCode : undefined,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast(d.error || "Lỗi thanh toán hoá đơn", "error");
        setPaying(false);
        return;
      }
      toast("Thanh toán hoá đơn thành công qua ví!", "success");
      setShowPay(null);
      setVoucherCode("");
      setVoucherInfo(null);
      load();
    } catch {
      toast("Lỗi kết nối máy chủ", "error");
    }
    setPaying(false);
  }

  const fmt = (t: string) =>
    new Date(t).toLocaleString("vi-VN", {
      dateStyle: "short",
      timeStyle: "short",
    });

  return (
    <AppShell title="Hoá đơn sạc xe">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header Title */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-extrabold font-display tracking-tight flex items-center gap-2.5">
              <Icon name="receipt" className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
              <span>Quản lý Hoá đơn & Biên lai</span>
            </h2>
            <p className="text-xs sm:text-sm text-muted mt-0.5">
              Lưu trữ chi tiết cước năng lượng, biểu giá Time-of-Use và hỗ trợ xuất PDF
            </p>
          </div>
          <span className="text-xs font-mono text-muted">{total} hoá đơn</span>
        </div>

        {/* Invoices List */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="skeleton h-36 rounded-2xl"></div>
            ))}
          </div>
        ) : invoices.length === 0 ? (
          <div className="card p-12 text-center space-y-3">
            <Icon name="receipt" className="w-12 h-12 mx-auto text-muted opacity-40" />
            <p className="font-bold text-base font-display">Chưa có hoá đơn nào</p>
            <p className="text-xs text-muted max-w-sm mx-auto">
              Khi bạn hoàn tất một phiên sạc xe, hệ thống sẽ tự động xuất hoá đơn tại đây.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {invoices.map((inv) => {
              const isPay = showPay === inv.id;
              const finalAmount =
                voucherInfo && isPay ? Math.max(0, inv.amount - voucherInfo.discount) : inv.amount;
              const isPaid = inv.status === "PAID";

              return (
                <div
                  key={inv.id}
                  className="card volt-line p-5 sm:p-6 space-y-4 border-2 transition-all shadow-sm hover:shadow-md"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-base font-display">
                          {inv.session?.slot?.station?.name || "Trạm sạc V-GREEN"}
                        </h3>
                        <span className="badge-slate text-[10px]">
                          Trụ {inv.session?.slot?.slotNumber}
                        </span>
                      </div>
                      <p className="text-xs text-muted font-mono mt-0.5">
                        Mã hoá đơn: #{inv.invoiceNo || inv.id?.slice(-8).toUpperCase()} • Ngày lập: {fmt(inv.createdAt)}
                      </p>
                    </div>

                    <span
                      className={`self-start sm:self-auto text-xs font-bold px-2.5 py-1 rounded-full ${
                        isPaid
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800"
                          : "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300 border border-amber-300"
                      }`}
                    >
                      {isPaid ? "✓ Đã thanh toán" : "Chờ thanh toán"}
                    </span>
                  </div>

                  {/* Financial & Energy Breakdown */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3.5 rounded-xl border" style={{ background: "var(--surface-2)", borderColor: "var(--border)" }}>
                    <div>
                      <p className="text-[10px] uppercase font-bold text-muted tracking-wider">Điện năng nạp</p>
                      <p className="text-base font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-0.5">
                        {(inv.energyKwh || 0).toFixed(2)} kWh
                      </p>
                    </div>

                    <div>
                      <p className="text-[10px] uppercase font-bold text-muted tracking-wider">Phương thức</p>
                      <p className="text-sm font-semibold mt-0.5">
                        {inv.paymentMethod === "wallet" ? "Ví điện tử" : "Thẻ / QR"}
                      </p>
                    </div>

                    <div className="col-span-2 sm:col-span-1 text-left sm:text-right">
                      <p className="text-[10px] uppercase font-bold text-muted tracking-wider">Tổng cước phí</p>
                      <p className="text-lg font-black font-mono mt-0.5 text-slate-900 dark:text-white">
                        {(inv.amount || 0).toLocaleString("vi-VN")} ₫
                      </p>
                    </div>
                  </div>

                  {/* Action Toolbar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <Link
                      href={`/invoices/${inv.id}/print`}
                      className="btn-secondary text-xs font-bold"
                    >
                      <Icon name="download" className="w-3.5 h-3.5" />
                      <span>Xem / In PDF Biên lai</span>
                    </Link>

                    {!isPaid && (
                      <button
                        onClick={() => {
                          setShowPay(isPay ? null : inv.id);
                          setVoucherCode("");
                          setVoucherInfo(null);
                          setVoucherError("");
                        }}
                        className="btn-primary text-xs font-bold"
                      >
                        <Icon name="wallet" className="w-3.5 h-3.5" />
                        <span>{isPay ? "Đóng bảng thanh toán" : "Thanh toán ngay bằng Ví"}</span>
                      </button>
                    )}
                  </div>

                  {/* Inline Payment & Voucher Form */}
                  {isPay && (
                    <div className="p-4 rounded-2xl border space-y-3 animate-fadeIn" style={{ background: "var(--card-bg)", borderColor: "var(--border)" }}>
                      <div className="space-y-1">
                        <label className="label">Áp dụng mã giảm giá (Voucher)</label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={voucherCode}
                            onChange={(e) => setVoucherCode(e.target.value.toUpperCase())}
                            placeholder="Nhập mã voucher (VD: WELCOME50)..."
                            className="input uppercase font-mono font-bold flex-1 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => checkVoucher(inv.amount)}
                            className="btn-secondary text-xs font-bold shrink-0"
                          >
                            Áp dụng
                          </button>
                        </div>
                      </div>

                      {voucherError && (
                        <p className="text-xs text-rose-600 flex items-center gap-1">
                          <Icon name="warning" className="w-3.5 h-3.5" />
                          <span>{voucherError}</span>
                        </p>
                      )}

                      {voucherInfo && (
                        <p className="text-xs text-emerald-600 font-bold flex items-center gap-1">
                          <Icon name="check" className="w-3.5 h-3.5" />
                          <span>Mã hợp lệ — Giảm {voucherInfo.discount.toLocaleString("vi-VN")} ₫</span>
                        </p>
                      )}

                      <div className="space-y-1.5 pt-2 border-t text-xs font-mono" style={{ borderColor: "var(--border)" }}>
                        <div className="flex justify-between text-muted">
                          <span>Tạm tính cước gốc:</span>
                          <span>{inv.amount.toLocaleString("vi-VN")} ₫</span>
                        </div>
                        {voucherInfo && (
                          <div className="flex justify-between text-emerald-600 font-bold">
                            <span>Chiết khấu Voucher:</span>
                            <span>-{voucherInfo.discount.toLocaleString("vi-VN")} ₫</span>
                          </div>
                        )}
                        <div className="flex justify-between text-sm font-black text-slate-900 dark:text-white pt-1">
                          <span>Số tiền thanh toán cuối cùng:</span>
                          <span className="text-emerald-600">{finalAmount.toLocaleString("vi-VN")} ₫</span>
                        </div>
                      </div>

                      <button
                        onClick={() => pay(inv.id)}
                        disabled={paying}
                        className="btn-primary w-full !py-3 font-bold text-xs justify-center shadow-lg"
                      >
                        {paying
                          ? "Đang xử lý giao dịch ví..."
                          : `Xác nhận thanh toán ${finalAmount.toLocaleString("vi-VN")} ₫`}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}

            {invoices.length < total && (
              <button
                onClick={() => load(pageRef.current + 1, true)}
                className="btn-secondary w-full text-xs font-bold !py-3 justify-center"
              >
                <span>Tải thêm hoá đơn cũ</span>
                <Icon name="chevrondown" className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
