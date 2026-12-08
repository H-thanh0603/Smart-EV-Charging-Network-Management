/**
 * Dynamic Pricing — ToU (Time of Use) + Demand Response.
 *
 * Mô hình giá thực tế cho EV charging tại VN:
 * - ToU (Time of Use): giá theo khung giờ, đã có trong Tariff
 * - Demand Response: tăng giá khi demand cao (nhiều xe sạc cùng lúc)
 * - Off-peak discount: giảm giá giờ thấp điểm để dàn đều tải
 * - Event pricing: giá đặc biệt sự kiện (Black Friday, Tết, etc.)
 *
 * Pipeline tính giá:
 *   1. Lấy base rate từ Tariff (theo giờ)
 *   2. Áp dụng demand multiplier (nếu có)
 *   3. Áp dụng event pricing (nếu có)
 *   4. Clamp min/max
 */

export interface PricingContext {
  hour: number; // 0-23
  dayOfWeek: number; // 0=Sun, 6=Sat
  isHoliday: boolean;
  activeSessionsAtStation: number; // đang sạc tại trạm
  totalSlotsAtStation: number; // tổng trụ tại trạm
  baseRatePerKwh: number; // từ Tariff
  isPeak: boolean; // từ Tariff
  /** Optional deterministic clock (defaults to current time, evaluated in UTC+7 Vietnam TZ). */
  now?: Date;
}

export interface DynamicPricingResult {
  baseRate: number;
  demandMultiplier: number;
  eventMultiplier: number;
  finalRate: number;
  reason: string;
}

// Demand response thresholds
const DEMAND_THRESHOLDS = [
  { occupancyRate: 0.5, multiplier: 1.0, label: "Bình thường" },
  { occupancyRate: 0.7, multiplier: 1.15, label: "Cao (+15%)" },
  { occupancyRate: 0.85, multiplier: 1.3, label: "Rất cao (+30%)" },
  { occupancyRate: 0.95, multiplier: 1.5, label: "Đầy (+50%)" },
];

// Event pricing (special days)
const EVENT_PRICING: Record<string, { multiplier: number; label: string }> = {
  "01-01": { multiplier: 1.2, label: "Tết Dương lịch" },
  "01-29": { multiplier: 1.5, label: "Tết Nguyên Đán (giá cao)" },
  "01-30": { multiplier: 1.5, label: "Tết Nguyên Đán" },
  "01-31": { multiplier: 1.5, label: "Tết Nguyên Đán" },
  "02-01": { multiplier: 1.5, label: "Tết Nguyên Đán" },
  "02-02": { multiplier: 1.3, label: "Tết Nguyên Đán" },
  "04-30": { multiplier: 1.2, label: "Giải phóng miền Nam" },
  "05-01": { multiplier: 1.2, label: "Quốc tế Lao động" },
  "09-02": { multiplier: 1.2, label: "Quốc khánh" },
  "12-24": { multiplier: 1.3, label: "Giáng sinh" },
  "12-31": { multiplier: 1.2, label: "Đêm Giao thừa" },
};

/** VN không DST (UTC+7 cố định) — giờ VN đúng cả khi server chạy UTC (Docker) hay +07 (dev). */
export function vnHour(date: Date | number = new Date()): number {
  const ms = typeof date === "number" ? date : date.getTime();
  return new Date(ms + 7 * 3600 * 1000).getUTCHours();
}

/** Epoch ms của boundary giờ VN kế tiếp — chia slice cước theo giờ VN, không theo TZ server. */
export function vnNextHourBoundary(ms: number): number {
  return Math.floor((ms + 7 * 3600 * 1000) / 3600000) * 3600000 + 3600000 - 7 * 3600 * 1000;
}

/**
 * Tính giá động theo context.
 */
export function calculateDynamicPricing(context: PricingContext): DynamicPricingResult {
  let demandMultiplier = 1.0;
  let demandReason = "Bình thường";
  let eventMultiplier = 1.0;
  let eventReason = "";

  // 1) Demand response
  if (context.totalSlotsAtStation > 0) {
    const occupancyRate = context.activeSessionsAtStation / context.totalSlotsAtStation;
    for (const threshold of DEMAND_THRESHOLDS) {
      if (occupancyRate >= threshold.occupancyRate) {
        demandMultiplier = threshold.multiplier;
        demandReason = threshold.label;
      }
    }
  }

  // 2) Event pricing (luôn tính theo lịch giờ Việt Nam UTC+7, bất biến theo TZ server)
  const vnDate = new Date((context.now ?? new Date()).getTime() + 7 * 3600 * 1000);
  const monthDay = `${String(vnDate.getUTCMonth() + 1).padStart(2, "0")}-${String(vnDate.getUTCDate()).padStart(2, "0")}`;
  const event = EVENT_PRICING[monthDay];
  if (event) {
    eventMultiplier = event.multiplier;
    eventReason = event.label;
  }

  // 3) Final rate
  const finalRate = Math.round(context.baseRatePerKwh * demandMultiplier * eventMultiplier);

  // Build reason string
  const reasons: string[] = [];
  if (context.isPeak) reasons.push("Cao điểm ToU");
  if (demandMultiplier > 1) reasons.push(`Demand: ${demandReason}`);
  if (eventMultiplier > 1) reasons.push(`Sự kiện: ${eventReason}`);
  if (reasons.length === 0) reasons.push("Giá cơ bản");

  return {
    baseRate: context.baseRatePerKwh,
    demandMultiplier,
    eventMultiplier,
    finalRate,
    reason: reasons.join(" + "),
  };
}

/**
 * Get occupancy rate cho 1 station (dùng cho UI + pricing).
 */
export function getOccupancyInfo(activeSessions: number, totalSlots: number): {
  rate: number;
  label: string;
  color: string;
} {
  const rate = totalSlots > 0 ? activeSessions / totalSlots : 0;
  if (rate < 0.3) return { rate, label: "Trống", color: "#10b981" };
  if (rate < 0.6) return { rate, label: "Vừa phải", color: "#f59e0b" };
  if (rate < 0.85) return { rate, label: "Đông", color: "#f97316" };
  return { rate, label: "Hết chỗ", color: "#ef4444" };
}

/**
 * Estimate giá cho session sắp tới (dùng cho reservation).
 */
export function estimateSessionCost(
  energyKwh: number,
  _startHour: number,
  _durationHours: number,
  baseRatePerKwh: number,
  isPeak: boolean
): {
  minCost: number;
  maxCost: number;
  estimatedCost: number;
} {
  // Simple estimate: peak rate × energy
  const peakRate = Math.round(baseRatePerKwh * 1.3); // assume max demand
  const offPeakRate = Math.round(baseRatePerKwh * 0.85); // assume min demand

  const minCost = Math.round(energyKwh * offPeakRate);
  const maxCost = Math.round(energyKwh * peakRate);
  // isPeak chọn đầu nào của khoảng — _startHour/_durationHours giữ chân chữ ký cho estimate theo tariff sau này
  const estimatedCost = Math.round(energyKwh * (isPeak ? peakRate : baseRatePerKwh));

  return { minCost, maxCost, estimatedCost };
}
