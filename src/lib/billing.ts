/**
 * Billing — vòng tiền khép kín cho phiên sạc.
 *
 * Trước đây: finalize chỉ tạo invoice UNPAID, không gì đảm bảo thu tiền —
 * user sạc xong có thể không bao giờ trả. Module này implement mô hình
 * preauth giống CPMS thương mại:
 *
 *   1. START: placeHold — giữ một khoản ước tính trong ví (available =
 *      balance - heldAmount phải đủ), đồng thời snapshot hệ số giá động
 *      vào session để quote == bill.
 *   2. FINALIZE: captureHold — giải phóng hold và trừ ví đúng số thực tế,
 *      invoice -> PAID ngay trong cùng transaction finalize. Nếu ví không
 *      đủ (tiêu thụ vượt hold): trừ hết phần có thể, phần dư là nợ —
 *      invoice UNPAID và user bị chặn phiên mới (assertNoBillingBlock).
 *   3. Huỷ phiên không tiêu thụ: releaseHold trả lại toàn bộ.
 *
 * Mọi hàm đều nhận Prisma transaction client — caller chịu trách nhiệm
 * đặt trong $transaction để giữ tính nguyên tử với phần còn lại.
 */
import { prisma } from "./prisma";
import { calculateDynamicPricing, vnHour } from "./pricing";

type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

export class BillingError extends Error {}

export type SessionBilling = {
  multiplier: number;
  ratePerKwh: number;
  holdAmount: number;
  pricingReason: string;
};

/**
 * Tính toán billing khi bắt đầu phiên — MỘT LẦN DUY NHẤT, snapshot vào session.
 * Gồm: chặn nợ, hệ số giá động (demand theo occupancy trạm + event), rate ToU
 * hiện tại, và số tiền cần giữ. finalize KHÔNG tra cứu lại — quote == bill.
 */
export async function prepareSessionBilling(
  tx: Tx,
  userId: string,
  stationId: string
): Promise<SessionBilling> {
  await assertNoBillingBlock(tx, userId);

  const [tariffs, station] = await Promise.all([
    tx.tariff.findMany({ where: { active: true } }),
    tx.station.findUnique({ where: { id: stationId }, select: { id: true } }),
  ]);
  const hour = vnHour();
  const tariff = tariffs.find((t) => hour >= t.startHour && hour < t.endHour);
  const ratePerKwh = tariff?.ratePerKwh ?? 3210;

  // Occupancy trạm — demand response
  const [activeSessions, totalSlots] = await Promise.all([
    tx.chargingSession.count({
      where: { status: "ACTIVE", slot: { stationId } },
    }),
    tx.slot.count({ where: { stationId } }),
  ]);
  const pricing = calculateDynamicPricing({
    hour,
    dayOfWeek: new Date().getDay(),
    isHoliday: false,
    activeSessionsAtStation: activeSessions,
    totalSlotsAtStation: totalSlots,
    baseRatePerKwh: ratePerKwh,
    isPeak: !!(tariff as any)?.isPeak,
  });
  const multiplier = +(pricing.demandMultiplier * pricing.eventMultiplier).toFixed(2);

  void station;
  return {
    multiplier,
    ratePerKwh,
    holdAmount: holdEstimateAmount(ratePerKwh, multiplier),
    pricingReason: pricing.reason,
  };
}


/** kWh ước tính tối thiểu cần giữ để được bắt đầu phiên sạc. */
export const HOLD_ESTIMATE_KWH = 10;

/** Hệ số an toàn: giữ thêm 20% so với ước tính để hấp thụ giá động. */
const HOLD_BUFFER = 1.2;

export function holdEstimateAmount(ratePerKwh: number, multiplier = 1): number {
  return Math.ceil(HOLD_ESTIMATE_KWH * ratePerKwh * multiplier * HOLD_BUFFER);
}

/**
 * Chặn user có nợ hoá đơn (UNPAID) khỏi bắt đầu phiên mới.
 * Throw BillingError("OUTSTANDING_DEBT") nếu còn nợ.
 */
export async function assertNoBillingBlock(tx: Tx, userId: string) {
  const debt = await tx.invoice.count({ where: { userId, status: "UNPAID" } });
  if (debt > 0) {
    throw new BillingError("OUTSTANDING_DEBT");
  }
}

/**
 * Giữ tiền trong ví cho một phiên sạc. Phải gọi trong cùng transaction
 * với chargingSession.create để không bao giờ có phiên ACTIVE thiếu hold.
 * Throw BillingError("INSUFFICIENT_BALANCE") nếu available không đủ.
 */
export async function placeHold(
  tx: Tx,
  userId: string,
  sessionId: string,
  amount: number
) {
  // Đảm bảo ví tồn tại
  const wallet = await tx.wallet.upsert({
    where: { userId },
    create: { userId, balance: 0 },
    update: {},
  });
  const available = wallet.balance - wallet.heldAmount;
  if (available < amount) throw new BillingError("INSUFFICIENT_BALANCE");

  await tx.wallet.update({
    where: { userId },
    data: { heldAmount: { increment: amount } },
  });
  await tx.walletHold.create({
    data: { userId, sessionId, amount, status: "ACTIVE" },
  });
}

/**
 * Capture khi finalize: giải phóng hold, trừ ví số thực tế.
 * Trả về { captured, debt }. Không throw khi ví thiếu — capture tối đa
 * có thể, phần dư caller xử lý như nợ (invoice giữ UNPAID).
 * Nếu không có hold (session legacy), vẫn capture từ balance thường.
 */
export async function captureHold(
  tx: Tx,
  userId: string,
  sessionId: string,
  actualAmount: number,
  note: string
): Promise<{ captured: number; debt: number; hadHold: boolean }> {
  const hold = await tx.walletHold.findUnique({ where: { sessionId } });
  const hadHold = !!hold && hold.status === "ACTIVE";

  const wallet = await tx.wallet.findUnique({ where: { userId } });
  const balance = wallet?.balance ?? 0;
  const captured = Math.max(0, Math.min(actualAmount, balance));
  const debt = actualAmount - captured;

  if (hadHold) {
    // Giải phóng hold trước — heldAmount không bao giờ âm (hold luôn <= phần đã increment)
    await tx.wallet.update({
      where: { userId },
      data: {
        heldAmount: { decrement: hold!.amount },
        balance: { decrement: captured },
      },
    });
    await tx.walletHold.update({
      where: { id: hold!.id },
      data: { status: "CAPTURED", resolvedAt: new Date() },
    });
  } else if (captured > 0) {
    await tx.wallet.update({
      where: { userId },
      data: { balance: { decrement: captured } },
    });
  }

  if (captured > 0) {
    await tx.walletTransaction.create({
      data: {
        userId,
        type: "PAYMENT",
        amount: -captured,
        balance: balance - captured,
        note,
      },
    });
  }
  return { captured, debt, hadHold };
}

/**
 * Release hold mà không thu tiền — phiên bị huỷ trước khi tiêu thụ.
 * Idempotent: không có hold ACTIVE thì noop.
 */
export async function releaseHold(tx: Tx, sessionId: string) {
  const hold = await tx.walletHold.findUnique({ where: { sessionId } });
  if (!hold || hold.status !== "ACTIVE") return;
  await tx.wallet.update({
    where: { userId: hold.userId },
    data: { heldAmount: { decrement: hold.amount } },
  });
  await tx.walletHold.update({
    where: { id: hold.id },
    data: { status: "RELEASED", resolvedAt: new Date() },
  });
}

/**
 * Dọn hold mồ côi — session không còn ACTIVE nhưng hold chưa resolve
 * (crash giữa chừng). Cron gọi định kỳ; an toàn chạy lại nhiều lần.
 */
export async function sweepOrphanHolds(): Promise<number> {
  // WalletHold cố tình không có FK tới session (session tạo cùng tx với hold,
  // tránh vòng FK) — sweep join thủ công.
  const active = await prisma.walletHold.findMany({ where: { status: "ACTIVE" } });
  let swept = 0;
  for (const hold of active) {
    const session = await prisma.chargingSession.findUnique({
      where: { id: hold.sessionId },
      select: { status: true },
    });
    if (!session || session.status !== "ACTIVE") {
      await prisma.$transaction(async (tx) => {
        await releaseHold(tx, hold.sessionId);
      });
      swept++;
    }
  }
  return swept;
}
