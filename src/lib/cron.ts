import { prisma } from "./prisma";
import { notify } from "./notify";
import { finalizeSession } from "./session";
import { sweepOrphanHolds } from "./billing";

/**
 * Một lần tick cron: huỷ reservation PENDING quá 15 phút check-in,
 * nhắc 15 phút và 5 phút trước giờ sạc. Nguồn duy nhất cho cả
 * /api/cron/reservation-reminder và scripts/cron-expire.ts.
 */
export async function cronTick() {
  const now = new Date();
  const cutoff = new Date(now.getTime() - 15 * 60 * 1000);
  const NO_SHOW_FEE = 20_000; // VND

  // 0. Dọn intent agent quá hạn confirm (không phạt — intent chưa phải reservation)
  await prisma.agentIntent.updateMany({
    where: { status: "PENDING", expiresAt: { lt: now } },
    data: { status: "EXPIRED" },
  });
  // ponytail: 2 query rời (update + delete), gộp 1 raw SQL khi cron chậm
  await prisma.agentIntent.deleteMany({
    where: { status: "EXPIRED", expiresAt: { lt: new Date(now.getTime() - 7 * 24 * 3600 * 1000) } },
  });

  // 1. Huỷ reservation quá 15 phút check-in (chưa check-in) + phạt no-show
  const expired = await prisma.reservation.findMany({
    where: { status: "PENDING", startTime: { lte: cutoff } },
    select: { id: true, userId: true, startTime: true },
  });
  let cancelled = 0;
  let reminded15 = 0;
  let reminded5 = 0;
  for (const r of expired) {
    const claimed = await prisma.$transaction(async (tx) => {
      // Claim 1 lần: 2 cron tick song song chỉ 1 huỷ + phạt được (chống double penalty)
      const c = await tx.reservation.updateMany({ where: { id: r.id, status: "PENDING" }, data: { status: "CANCELLED" } });
      if (c.count === 0) return 0;
      await tx.wallet.upsert({
        where: { userId: r.userId },
        update: {},
        create: { userId: r.userId, balance: 0, heldAmount: 0 },
      });
      const rows = await tx.$queryRaw<Array<{ balance: number; heldAmount: number }>>`
        SELECT "balance", "heldAmount" FROM "Wallet" WHERE "userId" = ${r.userId} FOR UPDATE
      `;
      const cur = rows[0] ?? { balance: 0, heldAmount: 0 };
      const spendable = Math.max(0, cur.balance - cur.heldAmount);
      const debit = Math.min(NO_SHOW_FEE, spendable);
      if (debit > 0) {
        const wallet = await tx.wallet.update({
          where: { userId: r.userId },
          data: { balance: { decrement: debit } },
        });
        await tx.walletTransaction.create({
          data: { userId: r.userId, type: "PENALTY", amount: -debit, balance: wallet.balance, note: `Phạt no-show lịch ${r.startTime.toLocaleString("vi-VN")}` },
        });
      }
      return 1;
    });
    if (!claimed) continue;
    cancelled++;
    await notify(r.userId, "Lịch đặt bị huỷ", `Lịch đặt lúc ${r.startTime.toLocaleString("vi-VN")} bị huỷ do quá 15 phút check-in. Bị phạt ${NO_SHOW_FEE.toLocaleString("vi-VN")}₫.`, { type: "WARNING", link: "/reservations" });
  }

  // 2. Nhắc 15 phút trước giờ sạc — 1 lần (reminderSentAt)
  const upcoming15 = await prisma.reservation.findMany({
    where: { status: "PENDING", reminderSentAt: null, startTime: { gte: new Date(now.getTime() + 14 * 60 * 1000), lte: new Date(now.getTime() + 15 * 60 * 1000) } },
    include: { slot: { include: { station: true } } },
  });
  for (const r of upcoming15) {
    // Claim trước khi notify — 2 tick song song chỉ 1 nhắc được (chống spam push)
    const claimed15 = await prisma.reservation.updateMany({ where: { id: r.id, reminderSentAt: null }, data: { reminderSentAt: now } });
    if (claimed15.count === 0) continue;
    reminded15++;
    await notify(r.userId, "⏰ Sắp đến giờ sạc", `Còn 15 phút trước giờ sạc tại ${r.slot.station.name}, trụ ${r.slot.slotNumber}`, { type: "INFO", link: "/reservations" });
  }

  // 3. Nhắc 5 phút trước — 1 lần (reminder5SentAt)
  const upcoming5 = await prisma.reservation.findMany({
    where: { status: "PENDING", reminder5SentAt: null, startTime: { gte: new Date(now.getTime() + 4 * 60 * 1000), lte: new Date(now.getTime() + 5 * 60 * 1000) } },
    include: { slot: { include: { station: true } } },
  });
  for (const r of upcoming5) {
    const claimed5 = await prisma.reservation.updateMany({ where: { id: r.id, reminder5SentAt: null }, data: { reminder5SentAt: now } });
    if (claimed5.count === 0) continue;
    reminded5++;
    await notify(r.userId, "⚡ Sạc trong 5 phút!", `Đến trạm ${r.slot.station.name} - trụ ${r.slot.slotNumber} ngay để check-in`, { type: "WARNING", link: "/reservations" });
  }

  // 4. Watchdog: auto-finalize session ACTIVE quá 24h (charge point mất kết nối vĩnh viễn)
  // Lấy đủ id 1 lần — finalizeSession tự claim updateMany bên trong nên song song an toàn
  const stuck = await prisma.chargingSession.findMany({
    where: { status: "ACTIVE", startTime: { lte: new Date(now.getTime() - 24 * 3600000) } },
    select: { id: true },
    take: 50, // ponytail: cap mỗi tick — cron 60s vẫn đuổi kịp backlog mà không kẹt tick
  });
  const results = await Promise.allSettled(stuck.map((s) => finalizeSession(s.id)));
  // Dọn hold mồ côi (crash giữa finalize) — idempotent, chạy cùng nhịp cron.
  const swept = await sweepOrphanHolds().catch(() => 0);
  if (swept > 0) console.log(`[cron] released ${swept} orphan wallet holds`);
  const finalized = results.filter((r) => r.status === "fulfilled").length;

  return { cancelled, reminded15, reminded5, watchdogFinalized: finalized, noShowFees: cancelled };
}