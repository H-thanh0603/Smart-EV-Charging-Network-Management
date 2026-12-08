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
  stationId: string,
  now: Date = new Date()
): Promise<SessionBilling> {
  await assertNoBillingBlock(tx, userId);

  const [tariffs, station] = await Promise.all([
    tx.tariff.findMany({ where: { active: true } }),
    tx.station.findUnique({ where: { id: stationId }, select: { id: true } }),
  ]);
  const hour = vnHour(now);
  const vnDay = new Date(now.getTime() + 7 * 3600 * 1000).getUTCDay();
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
    dayOfWeek: vnDay,
    isHoliday: false,
    activeSessionsAtStation: activeSessions,
    totalSlotsAtStation: totalSlots,
    baseRatePerKwh: ratePerKwh,
    isPeak: !!tariff?.isPeak,
    now,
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
async function lockWalletForUpdate(tx: Tx, userId: string): Promise<{ balance: number; heldAmount: number }> {
  await tx.wallet.upsert({
    where: { userId },
    create: { userId, balance: 0, heldAmount: 0 },
    update: {},
  });
  const rows = await tx.$queryRaw<Array<{ balance: number; heldAmount: number }>>`
    SELECT "balance", "heldAmount" FROM "Wallet" WHERE "userId" = ${userId} FOR UPDATE
  `;
  return rows[0] ?? { balance: 0, heldAmount: 0 };
}

/**
 * Đặt cọc preauth cho phiên sạc trong cùng transaction với session.create.
 * Dùng SELECT ... FOR UPDATE khóa row ví chống race (over-commit heldAmount > balance).
 */
export async function placeHold(
  tx: Tx,
  userId: string,
  sessionId: string,
  amount: number
) {
  if (amount < 0) throw new BillingError("INSUFFICIENT_BALANCE");
  const wallet = await lockWalletForUpdate(tx, userId);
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
 * Capture khi finalize: claim hold nguyên tử (ACTIVE -> CAPTURED), khóa row ví,
 * giải phóng hold và trừ ví tối đa trong phần spendable (không lẹm hold phiên khác).
 */
export async function captureHold(
  tx: Tx,
  userId: string,
  sessionId: string,
  actualAmount: number,
  note: string
): Promise<{ captured: number; debt: number; hadHold: boolean }> {
  const existingHold = await tx.walletHold.findUnique({ where: { sessionId } });
  let hadHold = false;
  let holdAmount = 0;

  if (existingHold && existingHold.status === "ACTIVE") {
    const claimed = await tx.walletHold.updateMany({
      where: { id: existingHold.id, status: "ACTIVE" },
      data: { status: "CAPTURED", resolvedAt: new Date() },
    });
    if (claimed.count === 1) {
      hadHold = true;
      holdAmount = existingHold.amount;
    }
  }

  const wallet = await lockWalletForUpdate(tx, userId);
  const remainingHeld = hadHold ? Math.max(0, wallet.heldAmount - holdAmount) : wallet.heldAmount;
  const spendable = Math.max(0, wallet.balance - remainingHeld);
  const captured = Math.max(0, Math.min(actualAmount, spendable));
  const debt = actualAmount - captured;

  let newBalance = wallet.balance;
  if (hadHold || captured > 0) {
    const updated = await tx.wallet.update({
      where: { userId },
      data: {
        ...(hadHold ? { heldAmount: { decrement: Math.min(holdAmount, wallet.heldAmount) } } : {}),
        ...(captured > 0 ? { balance: { decrement: captured } } : {}),
      },
    });
    newBalance = updated.balance;
  }

  if (captured > 0) {
    await tx.walletTransaction.create({
      data: {
        userId,
        type: "PAYMENT",
        amount: -captured,
        balance: newBalance,
        note,
      },
    });
  }
  return { captured, debt, hadHold };
}

/**
 * Release hold mà không thu tiền — phiên bị huỷ trước khi tiêu thụ.
 * Idempotent + atomic CAS: 2 caller song song chỉ 1 lần trừ heldAmount.
 */
export async function releaseHold(tx: Tx, sessionId: string): Promise<boolean> {
  const hold = await tx.walletHold.findUnique({ where: { sessionId } });
  if (!hold || hold.status !== "ACTIVE") return false;
  const claimed = await tx.walletHold.updateMany({
    where: { id: hold.id, status: "ACTIVE" },
    data: { status: "RELEASED", resolvedAt: new Date() },
  });
  if (claimed.count === 0) return false;
  const wallet = await lockWalletForUpdate(tx, hold.userId);
  const releaseAmt = Math.min(hold.amount, wallet.heldAmount);
  if (releaseAmt > 0) {
    await tx.wallet.update({
      where: { userId: hold.userId },
      data: { heldAmount: { decrement: releaseAmt } },
    });
  }
  return true;
}

/**
 * Dọn hold mồ côi — re-check session.status NGAY trong transaction trước khi release.
 */
export async function sweepOrphanHolds(): Promise<number> {
  const active = await prisma.walletHold.findMany({ where: { status: "ACTIVE" } });
  let swept = 0;
  for (const hold of active) {
    const released = await prisma.$transaction(async (tx) => {
      const session = await tx.chargingSession.findUnique({
        where: { id: hold.sessionId },
        select: { status: true },
      });
      if (session && session.status === "ACTIVE") return false;
      return releaseHold(tx, hold.sessionId);
    });
    if (released) swept++;
  }
  return swept;
}
