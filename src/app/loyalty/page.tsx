"use client";
import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { Icon } from "@/components/ui/Icon";
import { toast } from "@/components/ui/Toaster";

const TIER_CONFIG: Record<string, { bg: string; icon: string; name: string; tag: string }> = {
  BRONZE: {
    bg: "linear-gradient(135deg, #78350f 0%, #92400e 50%, #b45309 100%)",
    icon: "🥉",
    name: "Thành viên Đồng (Bronze)",
    tag: "Tích 1% điểm"
  },
  SILVER: {
    bg: "linear-gradient(135deg, #475569 0%, #64748b 50%, #94a3b8 100%)",
    icon: "🥈",
    name: "Thành viên Bạc (Silver)",
    tag: "Tích 2% điểm"
  },
  GOLD: {
    bg: "linear-gradient(135deg, #b45309 0%, #d97706 50%, #f59e0b 100%)",
    icon: "🥇",
    name: "Thành viên Vàng (Gold VIP)",
    tag: "Tích 3% điểm"
  },
  PLATINUM: {
    bg: "linear-gradient(135deg, #0e7490 0%, #0284c7 50%, #38bdf8 100%)",
    icon: "💎",
    name: "Thành viên Bạch kim (Platinum)",
    tag: "Tích 5% điểm"
  },
};

export default function LoyaltyPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [redeemAmount, setRedeemAmount] = useState(100);
  const [showRedeem, setShowRedeem] = useState(false);
  const [redeeming, setRedeeming] = useState(false);

  async function load() {
    try {
      const res = await fetch("/api/loyalty");
      const d = await res.json();
      setData(d);
    } catch {}
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function redeem() {
    setRedeeming(true);
    try {
      const res = await fetch("/api/loyalty/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ points: redeemAmount }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast(d.error || "Lỗi quy đổi điểm", "error");
        setRedeeming(false);
        return;
      }
      toast(
        `Quy đổi thành công ${d.value?.toLocaleString("vi-VN")} ₫ vào ví điện tử!`,
        "success"
      );
      setShowRedeem(false);
      load();
    } catch {
      toast("Lỗi kết nối máy chủ", "error");
    }
    setRedeeming(false);
  }

  if (loading) {
    return (
      <AppShell title="Khách hàng thân thiết">
        <div className="max-w-4xl mx-auto py-16 text-center space-y-3">
          <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="text-sm text-muted">Đang tải thông tin điểm thưởng...</p>
        </div>
      </AppShell>
    );
  }

  const { points = 0, tier = "BRONZE", currentTier, nextTier, allTiers = [], transactions = [] } = data || {};
  const currentConfig = TIER_CONFIG[tier] || TIER_CONFIG.BRONZE;
  const progress = nextTier && currentTier
    ? Math.min(100, Math.round(((points - currentTier.min) / (nextTier.min - currentTier.min)) * 100))
    : 100;

  return (
    <AppShell title="Khách hàng thân thiết (Loyalty)">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header Title */}
        <div>
          <h2 className="text-2xl font-extrabold font-display tracking-tight flex items-center gap-2">
            <Icon name="star" className="w-6 h-6 text-amber-500" />
            <span>Chương trình Khách hàng thân thiết</span>
          </h2>
          <p className="text-xs sm:text-sm text-muted mt-0.5">
            Tích lũy điểm trên mỗi kWh sạc xe, nâng hạng thành viên và đổi tiền vào ví
          </p>
        </div>

        {/* HERO TIER CARD */}
        <div
          className="rounded-3xl p-7 sm:p-8 text-white relative overflow-hidden shadow-2xl border border-white/20"
          style={{ background: currentConfig.bg }}
        >
          <div className="absolute -top-20 -right-20 w-80 h-80 bg-white/10 rounded-full blur-3xl pointer-events-none"></div>

          <div className="relative z-10 space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-white/80 uppercase font-bold tracking-widest">Hạng thành viên hiện tại</p>
                <div className="flex items-center gap-3 mt-1">
                  <span className="text-3xl sm:text-4xl">{currentConfig.icon}</span>
                  <h1 className="text-2xl sm:text-3xl font-black font-display">{tier}</h1>
                </div>
              </div>

              <span className="px-3 py-1 rounded-full text-xs font-bold bg-white/20 backdrop-blur-md border border-white/30">
                {currentConfig.tag}
              </span>
            </div>

            <div>
              <p className="text-xs text-white/80 uppercase tracking-wider font-semibold">Tổng điểm tích lũy</p>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span className="text-4xl sm:text-5xl font-black font-mono tracking-tight drop-shadow-md">
                  {points.toLocaleString("vi-VN")}
                </span>
                <span className="text-lg font-bold text-white/80">điểm</span>
              </div>
            </div>

            {/* Next Tier Progression Bar */}
            {nextTier && (
              <div className="space-y-2 pt-2 border-t border-white/20">
                <div className="flex justify-between text-xs text-white/90 font-semibold">
                  <span>Còn {(nextTier.min - points).toLocaleString("vi-VN")} điểm để nâng lên hạng {nextTier.name}</span>
                  <span>{progress}%</span>
                </div>
                <div className="h-3 bg-black/30 rounded-full overflow-hidden p-0.5 border border-white/20">
                  <div
                    className="h-full bg-white rounded-full transition-all duration-700 shadow-sm"
                    style={{ width: `${Math.max(5, progress)}%` }}
                  ></div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Perks & Redeem Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Current Tier Perks */}
          <div className="card p-6 space-y-4">
            <h3 className="font-bold text-base font-display flex items-center gap-2">
              <Icon name="sparkles" className="w-5 h-5 text-amber-500" />
              <span>Đặc quyền hạng {tier}</span>
            </h3>

            <ul className="space-y-3">
              {currentTier?.perks?.map((p: string) => (
                <li key={p} className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300">
                  <Icon name="check" className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                  <span>{p}</span>
                </li>
              )) || (
                <li className="text-xs text-muted">Tích điểm cho mọi phiên sạc hoàn thành</li>
              )}
            </ul>
          </div>

          {/* Points Redemption Box */}
          <div className="card volt-line p-6 space-y-4 border-2 border-emerald-500/20">
            <div>
              <h3 className="font-bold text-base font-display flex items-center gap-2">
                <Icon name="wallet" className="w-5 h-5 text-emerald-600" />
                <span>Quy đổi điểm ra tiền ví</span>
              </h3>
              <p className="text-xs text-muted mt-1">
                Tỷ lệ: <strong>100 điểm = 10.000 ₫</strong> nạp trực tiếp vào ví sạc xe
              </p>
            </div>

            <div className="p-4 rounded-xl border space-y-3" style={{ background: "var(--surface-2)", borderColor: "var(--border)" }}>
              <div className="flex justify-between items-center text-xs">
                <span className="text-muted">Điểm hiện có:</span>
                <span className="font-bold font-mono text-emerald-600">{points} điểm</span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-muted">Giá trị tương đương:</span>
                <span className="font-bold font-mono">{(points * 100).toLocaleString("vi-VN")} ₫</span>
              </div>
            </div>

            <button
              onClick={() => setShowRedeem(!showRedeem)}
              disabled={points < 100}
              className="btn-primary w-full text-xs font-bold !py-2.5 justify-center"
            >
              {points < 100 ? "Cần tối thiểu 100 điểm để đổi" : showRedeem ? "Đóng bảng quy đổi" : "Quy đổi điểm ngay"}
            </button>

            {showRedeem && (
              <div className="p-4 rounded-xl border space-y-3 animate-fadeIn" style={{ background: "var(--card-bg)", borderColor: "var(--border)" }}>
                <div>
                  <label className="label">Số điểm muốn đổi (bước nhảy 100 điểm)</label>
                  <input
                    type="number"
                    min="100"
                    max={points}
                    step="100"
                    value={redeemAmount}
                    onChange={(e) => setRedeemAmount(parseInt(e.target.value) || 100)}
                    className="input font-mono font-bold text-sm"
                  />
                  <p className="text-[11px] text-emerald-600 font-bold mt-1">
                    Nhận ngay: {(redeemAmount * 100).toLocaleString("vi-VN")} ₫ vào ví
                  </p>
                </div>

                <button
                  onClick={redeem}
                  disabled={redeeming || redeemAmount > points || redeemAmount < 100}
                  className="btn-primary w-full text-xs font-bold"
                >
                  {redeeming ? "Đang xử lý..." : `Xác nhận đổi ${redeemAmount} điểm`}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* All Tiers Breakdown */}
        <div className="card p-6 space-y-4">
          <h3 className="font-bold text-base font-display">Các cấp bậc thành viên V-GREEN</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {allTiers.map((t: any) => {
              const conf = TIER_CONFIG[t.name] || TIER_CONFIG.BRONZE;
              const isCurrent = tier === t.name;
              return (
                <div
                  key={t.name}
                  className={`p-4 rounded-2xl border-2 transition-all ${
                    isCurrent
                      ? "border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/30 shadow-md"
                      : "border-slate-200 dark:border-slate-800"
                  }`}
                >
                  <span className="text-3xl block mb-2">{conf.icon}</span>
                  <p className="font-bold text-sm font-display">{t.name}</p>
                  <p className="text-[11px] text-muted mt-0.5">≥ {t.min.toLocaleString("vi-VN")} điểm</p>
                  {isCurrent && (
                    <span className="badge-emerald text-[9px] mt-2 inline-block">Hạng của bạn</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Loyalty History Ledger */}
        <div className="card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-base font-display">Lịch sử tích lũy & Quy đổi điểm</h3>
            <span className="text-xs text-muted font-mono">{transactions.length} bản ghi</span>
          </div>

          {transactions.length === 0 ? (
            <div className="py-8 text-center text-muted text-xs">Chưa có giao dịch tích điểm nào</div>
          ) : (
            <div className="divide-y" style={{ borderColor: "var(--border)" }}>
              {transactions.map((t: any) => {
                const isPositive = t.points > 0;
                return (
                  <div key={t.id} className="py-3 flex items-center justify-between gap-4 first:pt-0 last:pb-0">
                    <div>
                      <p className="text-sm font-bold">{t.reason || (isPositive ? "Tích điểm phiên sạc" : "Đổi điểm ra tiền ví")}</p>
                      <p className="text-xs text-muted font-mono">
                        {new Date(t.createdAt).toLocaleDateString("vi-VN", {
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                        })}
                      </p>
                    </div>

                    <span
                      className={`text-sm font-black font-mono ${
                        isPositive ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600"
                      }`}
                    >
                      {isPositive ? "+" : ""}
                      {t.points} điểm
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
