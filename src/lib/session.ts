import { prisma } from "./prisma";
import { genInvoiceNo } from "./id-gen";
import { vnHour, vnNextHourBoundary } from "./pricing";
import { captureHold } from "./billing";

export function tierFromPoints(points: number) {
  if (points >= 5000) return "PLATINUM";
  if (points >= 2000) return "GOLD";
  if (points >= 500) return "SILVER";
  return "BRONZE";
}

type TariffShape = { startHour: number; endHour: number; ratePerKwh: number };
const FALLBACK_RATE = 3210;

// Cache tariff 60s — bảng này gần như tĩnh, finalizeSession gọi mỗi lần kết thúc
// phiên sạc (kể cả qua OCPP/cron) nên bỏ được 1 query/lần tính tiền.
let tariffCache: { data: TariffShape[]; exp: number } | null = null;
async function getActiveTariffs(): Promise<TariffShape[]> {
  if (tariffCache && tariffCache.exp > Date.now()) return tariffCache.data;
  const data = await prisma.tariff.findMany({ where: { active: true } });
  tariffCache = { data, exp: Date.now() + 60_000 };
  return data;
}
/** Admin đổi tariff cần gọi để không phục vụ giá cũ trong 60s. Test dùng trong resetDb. */
export function invalidateTariffCache() {
  tariffCache = null;
}

/**
 * Tính cước theo khung giờ khi session trải qua nhiều tariff (vd 22h→6h xuyên đêm).
 * Chia khoảng [start, end] thành các phân đoạn theo ranh giới giờ nguyên, prorate
 * năng lượng theo tỷ lệ thời gian mỗi đoạn. Guard 96 vòng = tối đa 96 giờ session.
 */
export function computeEnergyCost(
  tariffs: TariffShape[],
  start: Date,
  end: Date,
  totalKwh: number
): number {
  if (tariffs.length === 0 || end <= start) {
    return Math.round(totalKwh * FALLBACK_RATE);
  }
  const rateAt = (hour: number) => {
    const t = tariffs.find((t) => hour >= t.startHour && hour < t.endHour);
    return t?.ratePerKwh ?? null;
  };
  let subtotal = 0;
  let cur = start.getTime();
  const endMs = end.getTime();
  const totalMs = endMs - cur;
  let guard = 0;
  while (cur < endMs && guard < 96) {
    const rate = rateAt(vnHour(cur)) ?? FALLBACK_RATE;
    const sliceEnd = Math.min(vnNextHourBoundary(cur), endMs);
    subtotal += totalKwh * ((sliceEnd - cur) / totalMs) * rate;
    cur = sliceEnd;
    guard++;
  }
  if (cur < endMs) subtotal += totalKwh * ((endMs - cur) / totalMs) * FALLBACK_RATE; // ponytail: session >96h — tính phần còn lại giá thường thay vì bỏ sót
  return Math.round(subtotal);
}

export type FinalizeResult = {
  session: { id: string; status: string };
  invoice: {
    id: string;
    invoiceNo: string | null;
    energyKwh: number;
    subtotal: number | null;
    discount: number;
    amount: number;
    pointsEarned: number;
  };
  userId: string;
  energyKwh: number;
  subtotal: number;
  fleetDiscount: number;
  fleetDiscountRate: number;
  amount: number;
  pointsEarned: number;
};

/**
 * Kết thúc một phiên sạc ACTIVE: tính năng lượng, cước theo tariff, chiết khấu fleet,
 * tạo hóa đơn, cộng điểm loyalty + tự nâng hạng, giải phóng slot, đóng reservation.
 * Toàn bộ ghi DB nằm trong 1 transaction để đảm bảo nhất quán.
 *
 * @param sessionId  id phiên sạc
 * @param opts.energyKwhOverride  năng lượng thực đo (vd: từ OCPP MeterValues). Nếu không có, mô phỏng theo công suất * thời gian.
 * @throws Error("SESSION_NOT_FOUND") | Error("SESSION_NOT_ACTIVE")
 */
export async function finalizeSession(
  sessionId: string,
  opts?: { energyKwhOverride?: number; now?: Date }
): Promise<FinalizeResult> {
  const session = await prisma.chargingSession.findUnique({
    where: { id: sessionId },
    include: { slot: { include: { station: true } }, user: { include: { fleet: true } } },
  });
  if (!session) throw new Error("SESSION_NOT_FOUND");
  if (session.status !== "ACTIVE") throw new Error("SESSION_NOT_ACTIVE");

  const endTime = opts?.now ?? new Date();
  const durationHours = Math.max(
    (endTime.getTime() - new Date(session.startTime).getTime()) / 3600000,
    0
  );
  const energyKwh =
    opts?.energyKwhOverride != null
      ? +opts.energyKwhOverride.toFixed(3)
      : +(durationHours * session.slot.powerKw * 0.9).toFixed(3);

  // Tariff chia theo khung giờ — prorate năng lượng theo thời gian mỗi đoạn
  const tariffs = await getActiveTariffs();
  // Hệ số giá động snapshot lúc start — không tra cứu lại, quote == bill.
  const mult = session.pricingMultiplier ?? 1;
  const subtotal = Math.round(computeEnergyCost(tariffs, new Date(session.startTime), endTime, energyKwh) * mult);

  // Chiết khấu fleet (vd: tài xế Xanh SM)
  const fleetDiscountRate = session.user.fleet?.discountRate || 0;
  const fleetDiscount = Math.round((subtotal * fleetDiscountRate) / 100);
  const amount = subtotal - fleetDiscount;

  const pointsEarned = Math.floor(amount / 10000);
  const invoiceNo = genInvoiceNo();

  const invoice = await prisma.$transaction(async (tx) => {
    // Claim 1 lần: 2 request stop song song chỉ 1 finalize được (chống double invoice)
    const claimed = await tx.chargingSession.updateMany({
      where: { id: session.id, status: "ACTIVE" },
      data: { status: "COMPLETED", endTime, energyKwh },
    });
    if (claimed.count === 0) throw new Error("SESSION_NOT_ACTIVE");
    await tx.slot.update({ where: { id: session.slotId }, data: { status: "AVAILABLE" } });
    if (session.reservationId) {
      await tx.reservation.update({
        where: { id: session.reservationId },
        data: { status: "COMPLETED" },
      });
    }
    // Auto-capture: giải phóng hold + trừ ví số thực tế NGAY trong transaction
    // finalize. Đủ tiền -> invoice PAID (paymentMethod WALLET_AUTO). Thiếu ->
    // capture phần có được, invoice UNPAID = nợ, user bị chặn phiên mới.
    const cap = await captureHold(
      tx,
      session.userId,
      session.id,
      amount,
      `Sạc ${energyKwh} kWh — hoá đơn ${invoiceNo}`
    );
    const fullyPaid = cap.debt === 0 && amount >= 0 && cap.captured >= amount;
    const inv = await tx.invoice.create({
      data: {
        sessionId: session.id,
        userId: session.userId,
        energyKwh,
        subtotal,
        discount: fleetDiscount,
        amount,
        pointsEarned,
        invoiceNo,
        ...(fullyPaid
          ? { status: "PAID", paidAt: endTime, paymentMethod: "WALLET_AUTO" }
          : {}),
      },
    });
    if (pointsEarned > 0) {
      // Atomic increment chống lost-update khi finalize song song với redeem/dispute
      const updatedUser = await tx.user.update({
        where: { id: session.userId },
        data: { loyaltyPoints: { increment: pointsEarned } },
        select: { loyaltyPoints: true },
      });
      const newPoints = updatedUser.loyaltyPoints;
      await tx.user.update({
        where: { id: session.userId },
        data: { loyaltyTier: tierFromPoints(newPoints) },
      });
      await tx.loyaltyTransaction.create({
        data: {
          userId: session.userId,
          type: "EARN",
          points: pointsEarned,
          balance: newPoints,
          reason: `Phiên sạc ${energyKwh} kWh`,
        },
      });
    }
    return inv;
  });

  return {
    session: { id: session.id, status: "COMPLETED" },
    invoice: {
      id: invoice.id,
      invoiceNo: invoice.invoiceNo,
      energyKwh: invoice.energyKwh,
      subtotal: invoice.subtotal,
      discount: invoice.discount,
      amount: invoice.amount,
      pointsEarned: invoice.pointsEarned,
    },
    userId: session.userId,
    energyKwh,
    subtotal,
    fleetDiscount,
    fleetDiscountRate,
    amount,
    pointsEarned,
  };
}
