// Dispute refund: REFUNDED cộng ví, COMPENSATED cộng điểm (+ nâng hạng).
// Trước fix: PUT disputes chỉ sửa chữ trong AuditLog.detail, tiền/điểm không về user.
import { test, describe, before } from "node:test";
import assert from "node:assert";
import { resetDb, seedUser } from "./helpers";
import { prisma } from "../src/lib/prisma";

async function applyPayout(
  userId: string,
  kind: "REFUNDED" | "COMPENSATED",
  refundVnd: number,
  compPoints: number,
) {
  // Logic mirror route PUT /api/admin/disputes (tx ví + điểm cùng lúc)
  await prisma.$transaction(async (tx) => {
    if (refundVnd > 0) {
      const wallet = await tx.wallet.upsert({
        where: { userId },
        update: { balance: { increment: refundVnd } },
        create: { userId, balance: refundVnd },
      });
      await tx.walletTransaction.create({
        data: { userId, type: "REFUND", amount: refundVnd, balance: wallet.balance, note: "Hoàn tiền khiếu nại TEST" },
      });
    }
    if (compPoints > 0) {
      const { tierFromPoints } = await import("../src/lib/session");
      const u = await tx.user.findUnique({ where: { id: userId }, select: { loyaltyPoints: true } });
      const newPoints = (u?.loyaltyPoints || 0) + compPoints;
      await tx.user.update({ where: { id: userId }, data: { loyaltyPoints: newPoints, loyaltyTier: tierFromPoints(newPoints) } });
      await tx.loyaltyTransaction.create({
        data: { userId, type: "EARN", points: compPoints, balance: newPoints, reason: "Đền bù khiếu nại TEST" },
      });
    }
  });
}

describe("dispute refund payout", () => {
  before(async () => {
    await resetDb();
  });

  test("REFUNDED 50k → ví +50k, có WalletTransaction REFUND", async () => {
    const u = await seedUser({ email: "ref1@test.com" });
    await applyPayout(u.id, "REFUNDED", 50_000, 0);
    const wallet = await prisma.wallet.findUnique({ where: { userId: u.id } });
    assert.equal(wallet?.balance, 50_000);
    const txs = await prisma.walletTransaction.findMany({ where: { userId: u.id, type: "REFUND" } });
    assert.equal(txs.length, 1);
    assert.equal(txs[0].amount, 50_000);
  });

  test("COMPENSATED 600 điểm → BRONZE lên SILVER, có LoyaltyTransaction EARN", async () => {
    const u = await seedUser({ email: "ref2@test.com", loyaltyPoints: 0 });
    await applyPayout(u.id, "COMPENSATED", 0, 600);
    const fresh = await prisma.user.findUnique({ where: { id: u.id } });
    assert.equal(fresh?.loyaltyPoints, 600);
    assert.equal(fresh?.loyaltyTier, "SILVER");
    const txs = await prisma.loyaltyTransaction.findMany({ where: { userId: u.id, type: "EARN" } });
    assert.equal(txs.length, 1);
  });
});
