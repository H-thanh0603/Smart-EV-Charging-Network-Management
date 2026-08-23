"use client";
import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import AppShell from "@/components/AppShell";
import { Icon, BoltMark } from "@/components/ui/Icon";
import { toast } from "@/components/ui/Toaster";

const TOPUP_AMOUNTS = [50000, 100000, 200000, 500000, 1000000, 2000000];
const BANKS = [
  { code: "VNPAYQR", label: "Quét mã VNPAY-QR", icon: "smartphone", desc: "Sử dụng ứng dụng ngân hàng hoặc ví điện tử quét QR" },
  { code: "VNBANK", label: "Thẻ ATM / Tài khoản nội địa", icon: "wallet", desc: "Hỗ trợ hơn 40 ngân hàng (Vietcombank, Techcombank, MB...)" },
  { code: "INTCARD", label: "Thẻ thanh toán Quốc tế", icon: "bank", desc: "Hỗ trợ thẻ Visa, MasterCard, JCB, American Express" },
];

function WalletContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const status = searchParams.get("status");
  const txn = searchParams.get("txn");
  const successAmount = searchParams.get("amount");

  const [wallet, setWallet] = useState<any>(null);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showTopup, setShowTopup] = useState(false);
  const [amount, setAmount] = useState("200000");
  const [bank, setBank] = useState("VNPAYQR");
  const [processing, setProcessing] = useState(false);

  async function load() {
    try {
      const res = await fetch("/api/wallet");
      const d = await res.json();
      setWallet(d.wallet);
      setTransactions(Array.isArray(d.transactions) ? d.transactions : []);
    } catch {}
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (status === "success") {
      load();
      const t = setTimeout(() => router.replace("/wallet"), 5000);
      return () => clearTimeout(t);
    }
  }, [status]);

  async function topupVNPay() {
    const val = parseFloat(amount);
    if (!val || val < 10000) {
      toast("Số tiền nạp tối thiểu là 10.000 ₫", "error");
      return;
    }
    setProcessing(true);
    try {
      const res = await fetch("/api/wallet/topup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: Math.round(val), bankCode: bank }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast(d.error || "Lỗi tạo giao dịch nạp tiền", "error");
        setProcessing(false);
        return;
      }
      window.location.href = d.paymentUrl;
    } catch {
      toast("Lỗi kết nối máy chủ", "error");
      setProcessing(false);
    }
  }

  const fmt = (t: string) =>
    new Date(t).toLocaleString("vi-VN", {
      dateStyle: "short",
      timeStyle: "short",
    });

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Topup feedback banners */}
      {status === "success" && (
        <div className="card p-4 bg-emerald-50 dark:bg-emerald-950/30 border-2 border-emerald-300 dark:border-emerald-800 animate-fadeIn">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-emerald-500 rounded-full flex items-center justify-center text-white text-lg font-bold shadow-md">
              ✓
            </div>
            <div className="flex-1">
              <p className="font-bold text-emerald-900 dark:text-emerald-200">Nạp tiền vào ví thành công!</p>
              <p className="text-xs text-emerald-700 dark:text-emerald-300">
                +{Number(successAmount).toLocaleString("vi-VN")} ₫ đã được cộng vào số dư khả dụng. Mã giao dịch: {txn}
              </p>
            </div>
          </div>
        </div>
      )}

      {status === "failed" && (
        <div className="card p-4 bg-rose-50 dark:bg-rose-950/30 border-2 border-rose-300 dark:border-rose-800 animate-fadeIn">
          <p className="font-bold text-rose-900 dark:text-rose-200">Giao dịch nạp tiền chưa hoàn tất</p>
          <p className="text-xs text-rose-700 dark:text-rose-300 mt-1">
            Giao dịch bị huỷ hoặc có lỗi từ phía cổng thanh toán. Tài khoản ngân hàng của bạn không bị trừ tiền.
          </p>
        </div>
      )}

      {/* VIRTUAL HOLOGRAPHIC EV CHARGE WALLET CARD */}
      {loading ? (
        <div className="skeleton h-60 rounded-3xl"></div>
      ) : (
        <div
          className="rounded-3xl p-7 sm:p-8 text-white relative overflow-hidden shadow-2xl border border-emerald-400/30 group"
          style={{
            background: "linear-gradient(135deg, #047857 0%, #065f46 35%, #0891b2 75%, #0284c7 100%)"
          }}
        >
          {/* Hologram glow decoration */}
          <div className="absolute -right-20 -bottom-20 w-80 h-80 bg-white/10 rounded-full blur-2xl pointer-events-none"></div>
          <div className="absolute top-0 right-1/4 w-40 h-40 bg-cyan-400/20 rounded-full blur-xl pointer-events-none"></div>

          <div className="relative z-10 space-y-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center shadow-md">
                  <BoltMark className="w-6 h-6 text-white" />
                </div>
                <div>
                  <p className="font-bold tracking-wider font-display text-sm">V-GREEN PAY</p>
                  <p className="text-[10px] text-emerald-100 uppercase tracking-widest">Smart EV Card</p>
                </div>
              </div>

              <span className="px-3 py-1 rounded-full text-xs font-bold bg-white/15 backdrop-blur-md border border-white/20 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-300 animate-pulse"></span>
                Active Wallet
              </span>
            </div>

            <div>
              <p className="text-xs text-emerald-100 uppercase tracking-wider font-semibold">Số dư ví khả dụng</p>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-4xl sm:text-5xl font-black font-mono tracking-tight text-white drop-shadow-md">
                  {(wallet?.balance || 0).toLocaleString("vi-VN")}
                </span>
                <span className="text-xl font-bold text-emerald-200">₫</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-white/20">
              <p className="text-xs font-mono text-emerald-100 tracking-widest">
                •••• •••• •••• {wallet?.id ? wallet.id.slice(-4).toUpperCase() : "8899"}
              </p>

              <button
                onClick={() => setShowTopup(!showTopup)}
                className="btn-secondary !bg-white !text-emerald-800 !font-bold text-xs !py-2.5 shadow-lg hover:!bg-emerald-50 transition"
              >
                <Icon name="plus" className="w-4 h-4 text-emerald-700" />
                <span>{showTopup ? "Đóng bảng nạp" : "Nạp tiền vào ví qua VNPay"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TOPUP MODAL / DRAWER */}
      {showTopup && (
        <div className="card volt-line p-6 sm:p-7 space-y-5 animate-fadeIn border-2 border-emerald-500/30">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Icon name="bank" className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold font-display">Nạp tiền vào Ví điện tử</h3>
              <p className="text-xs text-muted">Chọn số tiền và cổng thanh toán bảo mật</p>
            </div>
          </div>

          {/* Quick preset amounts */}
          <div className="space-y-2">
            <label className="label">Chọn nhanh số tiền nạp</label>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {TOPUP_AMOUNTS.map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setAmount(v.toString())}
                  className={`p-3 rounded-xl border-2 text-xs font-bold transition-all ${
                    amount === v.toString()
                      ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 shadow-sm"
                      : "border-slate-200 dark:border-slate-700 hover:border-slate-300"
                  }`}
                >
                  {(v / 1000).toLocaleString("vi-VN")}k ₫
                </button>
              ))}
            </div>
          </div>

          {/* Custom amount input */}
          <div>
            <label className="label">Hoặc nhập số tiền tùy ý (tối thiểu 10.000 ₫)</label>
            <div className="relative">
              <input
                type="number"
                placeholder="Nhập số tiền..."
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="input text-base font-mono pr-12 font-bold"
              />
              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-bold text-muted">₫</span>
            </div>
          </div>

          {/* Payment Methods */}
          <div className="space-y-2">
            <label className="label">Phương thức thanh toán</label>
            <div className="space-y-2">
              {BANKS.map((b) => (
                <label
                  key={b.code}
                  className={`flex items-start gap-3 p-3.5 border-2 rounded-xl cursor-pointer transition-all ${
                    bank === b.code
                      ? "border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/30"
                      : "border-slate-200 dark:border-slate-800 hover:border-slate-300"
                  }`}
                >
                  <input
                    type="radio"
                    name="bank"
                    checked={bank === b.code}
                    onChange={() => setBank(b.code)}
                    className="mt-1 accent-emerald-500"
                  />
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
                    <Icon name={b.icon} className="w-4 h-4" />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-bold">{b.label}</p>
                    <p className="text-xs text-muted leading-relaxed">{b.desc}</p>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* Sandbox helper instructions */}
          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 space-y-1">
            <p className="font-bold flex items-center gap-1.5">
              <Icon name="info" className="w-4 h-4" />
              <span>Thông tin thẻ thử nghiệm Sandbox VNPay:</span>
            </p>
            <p className="font-mono">
              Số thẻ: <code className="bg-white dark:bg-slate-900 px-1.5 py-0.5 rounded font-bold">9704198526191432198</code> | Tên: <code className="bg-white dark:bg-slate-900 px-1.5 py-0.5 rounded">NGUYEN VAN A</code> | OTP: <code className="bg-white dark:bg-slate-900 px-1.5 py-0.5 rounded font-bold">123456</code>
            </p>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-3 pt-2">
            <button
              onClick={topupVNPay}
              disabled={!amount || parseFloat(amount) < 10000 || processing}
              className="btn-primary flex-1 !py-3 font-bold text-sm"
            >
              <Icon name="bolt" className="w-4 h-4" />
              <span>
                {processing
                  ? "Đang chuyển đến cổng VNPay..."
                  : `Xác nhận nạp ${amount ? Number(amount).toLocaleString("vi-VN") + " ₫" : ""}`}
              </span>
            </button>
            <button onClick={() => setShowTopup(false)} className="btn-secondary !py-3 text-sm">
              Đóng
            </button>
          </div>
        </div>
      )}

      {/* TRANSACTION LEDGER */}
      <div className="card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold font-display">Lịch sử giao dịch ví</h3>
            <p className="text-xs text-muted">Toàn bộ biến động số dư nạp tiền và thanh toán sạc xe</p>
          </div>
          <span className="text-xs font-mono text-muted">{transactions.length} giao dịch</span>
        </div>

        {transactions.length === 0 ? (
          <div className="py-12 text-center text-muted space-y-2">
            <Icon name="wallet" className="w-10 h-10 mx-auto opacity-30" />
            <p className="font-bold text-sm">Chưa có giao dịch nào</p>
            <p className="text-xs text-muted">Các khoản nạp tiền và trừ cước sạc sẽ hiển thị tại đây.</p>
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: "var(--border)" }}>
            {transactions.map((t) => {
              const isPositive = t.amount > 0;
              return (
                <div key={t.id} className="py-3.5 flex items-center justify-between gap-4 first:pt-0 last:pb-0">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center text-base font-bold shrink-0 ${
                        isPositive
                          ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                          : "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {t.type === "TOPUP" ? "↓" : t.type === "REFUND" ? "↶" : "↑"}
                    </div>
                    <div>
                      <p className="text-sm font-bold">{t.note || (isPositive ? "Nạp tiền vào ví" : "Thanh toán phiên sạc")}</p>
                      <p className="text-xs text-muted font-mono">{fmt(t.createdAt)}</p>
                    </div>
                  </div>

                  <div className="text-right">
                    <p
                      className={`text-sm font-black font-mono ${
                        isPositive ? "text-emerald-600 dark:text-emerald-400" : "text-slate-800 dark:text-slate-200"
                      }`}
                    >
                      {isPositive ? "+" : ""}
                      {t.amount.toLocaleString("vi-VN")} ₫
                    </p>
                    <p className="text-[11px] text-muted font-mono">
                      Số dư sau GD: {t.balance?.toLocaleString("vi-VN")} ₫
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default function WalletPage() {
  return (
    <AppShell title="Ví điện tử EV">
      <Suspense>
        <WalletContent />
      </Suspense>
    </AppShell>
  );
}
