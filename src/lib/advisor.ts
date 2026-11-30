import { prisma } from "./prisma";
import { getLiveStations, type LiveStation } from "./live";
import { calculateDynamicPricing, vnHour } from "./pricing";

export type AdvisorInput = {
  lat?: number;
  lng?: number;
  connectorType?: string;
  energyKwh?: number;
  limit?: number;
};

type ScoredRecommendation = AdvisorRecommendation & { penalty: number };

export type AdvisorRecommendation = {
  stationId: string;
  stationName: string;
  address: string;
  slotId: string | null;
  slotNumber: string | null;
  connectorType: string | null;
  powerKw: number;
  distanceKm: number | null;
  availableNow: boolean;
  waitMinutes: number;
  chargeMinutes: number;
  totalMinutes: number;
  pricePerKwh: number;
  estimatedCost: number;
  offPeakCost: number;
  potentialSaving: number;
  score: number;
  rank: number;
  reasons: string[];
  warnings: string[];
};

const FALLBACK_RATE = 3858;
const ASSUMED_SPEED_KMH = 28;
const CHARGER_EFFICIENCY = 0.9;

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const r = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return r * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

function rateForHour(tariffs: { startHour: number; endHour: number; ratePerKwh: number; isPeak: boolean }[], hour: number) {
  return tariffs.find((t) => hour >= t.startHour && hour < t.endHour) || null;
}

function money(n: number) {
  return Math.max(0, Math.round(n));
}

/**
 * Smart Charge Advisor: deterministic constrained scoring.
 * Không dùng AI đen hộp — mọi quyết định phải giải thích được bằng giá, thời gian,
 * khoảng cách, công suất, connector và availability realtime.
 */
export async function recommendCharging(input: AdvisorInput): Promise<AdvisorRecommendation[]> {
  const energyKwh = clamp(input.energyKwh ?? 20, 1, 150);
  const limit = Math.floor(clamp(input.limit ?? 5, 1, 10));
  const connectorType = input.connectorType?.trim().toUpperCase() || null;
  const hasLocation = typeof input.lat === "number" && typeof input.lng === "number" && Number.isFinite(input.lat) && Number.isFinite(input.lng);

  const [stations, tariffs] = await Promise.all([
    getLiveStations(),
    prisma.tariff.findMany({ where: { active: true }, select: { startHour: true, endHour: true, ratePerKwh: true, isPeak: true } }),
  ]);

  const hour = vnHour();
  const tariff = rateForHour(tariffs, hour);
  const bestTariff = tariffs.length ? tariffs.reduce((a, b) => (a.ratePerKwh < b.ratePerKwh ? a : b)) : null;
  const baseRate = tariff?.ratePerKwh ?? FALLBACK_RATE;
  const offPeakRate = bestTariff?.ratePerKwh ?? Math.min(FALLBACK_RATE, baseRate);

  const candidates: ScoredRecommendation[] = stations.flatMap((station) => scoreStation(station, {
    energyKwh,
    connectorType,
    hasLocation,
    lat: input.lat,
    lng: input.lng,
    baseRate,
    isPeak: !!tariff?.isPeak,
    offPeakRate,
    bestTariff,
  }));

  const usable = candidates.filter((c) => c.slotId);
  // scoreStation trả penalty thô (thấp hơn là tốt hơn). Chuẩn hoá thành điểm 50–99
  // theo nhóm kết quả thực tế thay vì một công thức tuyệt đối dễ bão hoà.
  usable.sort((a, b) => a.penalty - b.penalty || a.totalMinutes - b.totalMinutes || a.estimatedCost - b.estimatedCost);
  const best = usable[0]?.penalty ?? 0;
  const worst = usable[usable.length - 1]?.penalty ?? best;
  return usable.slice(0, limit).map(({ penalty, ...c }, i) => {
    const normalized = worst === best ? 0 : (penalty - best) / (worst - best);
    return { ...c, score: Math.round(95 - normalized * 45), rank: i + 1 };
  });
}

function scoreStation(station: LiveStation, ctx: {
  energyKwh: number;
  connectorType: string | null;
  hasLocation: boolean;
  lat?: number;
  lng?: number;
  baseRate: number;
  isPeak: boolean;
  offPeakRate: number;
  bestTariff: { startHour: number; endHour: number; ratePerKwh: number } | null;
}): ScoredRecommendation[] {
  const matching = station.slots.filter((s) => !ctx.connectorType || s.connectorType.toUpperCase() === ctx.connectorType);
  if (matching.length === 0) return [];
  const available = matching.filter((s) => s.status === "AVAILABLE").sort((a, b) => b.powerKw - a.powerKw);
  const anyOperational = matching.filter((s) => s.status !== "MAINTENANCE" && s.status !== "OFFLINE").sort((a, b) => b.powerKw - a.powerKw);
  const slot = available[0] || anyOperational[0];
  if (!slot) return [];

  const availableNow = !!available[0];
  const waitMinutes = availableNow ? 0 : Math.max(5, Math.min(...station.activeSessions.map((s) => s.remainingMin), 45) || 25);
  const chargeMinutes = Math.ceil((ctx.energyKwh / Math.max(slot.powerKw * CHARGER_EFFICIENCY, 1)) * 60) + 6;
  const distanceKm = ctx.hasLocation && station.lat != null && station.lng != null
    ? haversineKm(ctx.lat!, ctx.lng!, station.lat, station.lng)
    : null;
  const travelMinutes = distanceKm == null ? 0 : Math.ceil((distanceKm / ASSUMED_SPEED_KMH) * 60);
  const totalMinutes = travelMinutes + waitMinutes + chargeMinutes;

  const pricing = calculateDynamicPricing({
    hour: vnHour(),
    dayOfWeek: new Date().getDay(),
    isHoliday: false,
    activeSessionsAtStation: station.occupied,
    totalSlotsAtStation: station.total,
    baseRatePerKwh: ctx.baseRate,
    isPeak: ctx.isPeak,
  });
  const estimatedCost = money(ctx.energyKwh * pricing.finalRate);
  const offPeakCost = money(ctx.energyKwh * ctx.offPeakRate);
  const potentialSaving = Math.max(0, estimatedCost - offPeakCost);

  // Cost-of-inconvenience model: đổi thời gian/km thành chi phí cơ hội để so sánh cùng một đơn vị.
  // 120k VND/h là mặc định conservative cho thời gian đô thị; 8k/km gồm năng lượng + hao mòn xe.
  const timeCost = totalMinutes * 2000;
  const distanceCost = (distanceKm ?? 0) * 8000;
  const rawPenalty = estimatedCost + timeCost + distanceCost;
  const availabilityBonus = availableNow ? -15000 : 25000;
  const qualityBonus = -Math.round((station.rating || 0) * 5000) - (station.isPremium ? 5000 : 0);
  const powerBonus = -Math.min(slot.powerKw, 150) * 100;
  const penalty = rawPenalty + availabilityBonus + qualityBonus + powerBonus;
  const score = 0; // chuẩn hoá sau khi đã có toàn bộ candidates

  const reasons: string[] = [];
  if (availableNow) reasons.push(`${station.available} trụ tương thích đang trống`);
  else reasons.push(`Không trống ngay — dự kiến chờ khoảng ${waitMinutes} phút`);
  if (distanceKm != null) reasons.push(`Cách ${distanceKm.toFixed(1)} km (~${travelMinutes} phút di chuyển)`);
  reasons.push(`Trụ ${slot.powerKw} kW, ước tính sạc ${chargeMinutes} phút cho ${ctx.energyKwh} kWh`);
  reasons.push(`Giá hiện tại ${pricing.finalRate.toLocaleString("vi-VN")}₫/kWh (${pricing.reason})`);
  if (potentialSaving > 5000 && ctx.bestTariff) {
    reasons.push(`Có thể tiết kiệm ~${potentialSaving.toLocaleString("vi-VN")}₫ nếu sạc khung ${ctx.bestTariff.startHour}h–${ctx.bestTariff.endHour}h`);
  }
  if (station.rating >= 4.5) reasons.push(`Đánh giá trạm tốt (${station.rating.toFixed(1)}/5)`);

  const warnings: string[] = [];
  if (!availableNow) warnings.push("Availability có thể thay đổi trước khi bạn tới nơi");
  if (pricing.demandMultiplier > 1) warnings.push("Trạm đang đông nên giá demand-response cao hơn bình thường");
  if (distanceKm != null && distanceKm > 15) warnings.push("Quãng đường xa có thể làm mất lợi thế giá rẻ");

  return [{
    stationId: station.id,
    stationName: station.name,
    address: station.address,
    slotId: availableNow ? slot.id : null,
    slotNumber: slot.slotNumber,
    connectorType: slot.connectorType,
    powerKw: slot.powerKw,
    distanceKm: distanceKm == null ? null : +distanceKm.toFixed(2),
    availableNow,
    waitMinutes,
    chargeMinutes,
    totalMinutes,
    pricePerKwh: pricing.finalRate,
    estimatedCost,
    offPeakCost,
    potentialSaving,
    score,
    penalty,
    rank: 0,
    reasons,
    warnings,
  }];
}
