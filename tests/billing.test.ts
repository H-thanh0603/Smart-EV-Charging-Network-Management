import { test } from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../src/lib/prisma";
import { finalizeSession } from "../src/lib/session";
import {
  prepareSessionBilling,
  placeHold,
  releaseHold,
  sweepOrphanHolds,
  BillingError,
} from "../src/lib/billing";
import { resetDb, seedUser, seedStation, seedSlot, seedTariff } from "./helpers";

async function seedUserWithWallet(balance: number) {
  const user = await seedUser({ email: `u${Math.random()}@t.com` });
  await prisma.wallet.create({ data: { userId: user.id, balance } });
  return user;
}

async function seedActiveSessionWithHold(balance: number, multiplier = 1) {
  const user = await seedUserWithWallet(balance);
  const station = await seedStation();
  const slot = await seedSlot(station.id);
  await seedTariff();
  const billing = { multiplier, ratePerKwh: 3210, holdAmount: 38400 }; // 10kWh*3210*1.2 (x1.0)
  const session = await prisma.$transaction(async (tx) => {
    const s = await tx.chargingSession.create({
      data: {
        userId: user.id,
        slotId: slot.id,
        startTime: new Date(Date.now() - 2 * 3600000),
        status: "ACTIVE",
        pricingMultiplier: multiplier,
      },
    });
    await placeHold(tx, user.id, s.id, billing.holdAmount);
    return s;
  });
  return { user, slot, session, holdAmount: billing.holdAmount };
}

test("placeHold giữ tiền: available giảm, thiếu thì throw", async () => {
  await resetDb();
  const user = await seedUserWithWallet(100_000);
  const station = await seedStation();
  const slot = await seedSlot(station.id);
  const session = await prisma.chargingSession.create({
    data: { userId: user.id, slotId: slot.id, startTime: new Date(), status: "ACTIVE" },
  });

  await prisma.$transaction(async (tx) => {
    await placeHold(tx, user.id, session.id, 40_000);
  });
  const w = await prisma.wallet.findUnique({ where: { userId: user.id } });
  assert.equal(w!.balance, 100_000);
  assert.equal(w!.heldAmount, 40_000); // available = 60k

  // Giữ vượt available phải throw
  const s2 = await prisma.chargingSession.create({
    data: { userId: user.id, slotId: slot.id, startTime: new Date(), status: "ACTIVE" },
  });
  await assert.rejects(
    prisma.$transaction(async (tx) => {
      await placeHold(tx, user.id, s2.id, 70_000);
    }),
    (e: any) => e instanceof BillingError && e.message === "INSUFFICIENT_BALANCE"
  );
});

test("finalize auto-capture: invoice PAID, ví trừ đúng, hold giải phóng", async () => {
  await resetDb();
  const { user, session, holdAmount } = await seedActiveSessionWithHold(500_000);

  const r = await finalizeSession(session.id, { energyKwhOverride: 10 });
  assert.equal(r.amount, 32_100); // 10kWh × 3210

  const invoice = await prisma.invoice.findUnique({ where: { sessionId: session.id } });
  assert.equal(invoice!.status, "PAID", "đủ tiền → auto PAID");
  assert.equal(invoice!.paymentMethod, "WALLET_AUTO");

  const w = await prisma.wallet.findUnique({ where: { userId: user.id } });
  assert.equal(w!.balance, 500_000 - 32_100, "trừ đúng số thực tế, không phải số hold");
  assert.equal(w!.heldAmount, 0, "hold giải phóng hết");

  const hold = await prisma.walletHold.findUnique({ where: { sessionId: session.id } });
  assert.equal(hold!.status, "CAPTURED");
  assert.equal(hold!.amount, holdAmount);

  const wt = await prisma.walletTransaction.findFirst({ where: { userId: user.id } });
  assert.equal(wt!.amount, -32_100);
});

test("thiếu tiền: capture phần có, invoice UNPAID = nợ, phiên sau bị chặn", async () => {
  await resetDb();
  // Hold 38400 lúc start, nhưng tiêu thụ thực 20kWh = 64200 > ví 50000
  const { user, session } = await seedActiveSessionWithHold(50_000);

  await finalizeSession(session.id, { energyKwhOverride: 20 });
  const invoice = await prisma.invoice.findUnique({ where: { sessionId: session.id } });
  assert.equal(invoice!.amount, 64_200);
  assert.equal(invoice!.status, "UNPAID", "thiếu tiền → nợ");

  const w = await prisma.wallet.findUnique({ where: { userId: user.id } });
  assert.equal(w!.balance, 0, "capture hết phần có thể");
  assert.equal(w!.heldAmount, 0);

  // User còn nợ → prepareSessionBilling chặn phiên mới
  await assert.rejects(
    prisma.$transaction(async (tx) => {
      const st = await seedStation();
      await prepareSessionBilling(tx, user.id, st.id);
    }),
    (e: any) => e instanceof BillingError && e.message === "OUTSTANDING_DEBT"
  );
});

test("pricingMultiplier snapshot được áp vào subtotal (quote == bill)", async () => {
  await resetDb();
  const { session } = await seedActiveSessionWithHold(500_000, 1.3);
  const r = await finalizeSession(session.id, { energyKwhOverride: 10 });
  // 10 × 3210 × 1.3 = 41730
  assert.equal(r.subtotal, 41_730);
});

test("releaseHold idempotent + sweepOrphanHolds dọn hold mồ côi", async () => {
  await resetDb();
  const { user, session } = await seedActiveSessionWithHold(100_000);

  // Session bị cancel/complete không qua finalize (giả lập crash)
  await prisma.chargingSession.update({
    where: { id: session.id },
    data: { status: "COMPLETED", endTime: new Date() },
  });
  const swept = await sweepOrphanHolds();
  assert.equal(swept, 1);

  const w = await prisma.wallet.findUnique({ where: { userId: user.id } });
  assert.equal(w!.heldAmount, 0);
  assert.equal(w!.balance, 100_000, "không trừ tiền khi chỉ release");

  // releaseHold trên hold đã RESOLVED → noop, không throw
  await prisma.$transaction(async (tx) => {
    await releaseHold(tx, session.id);
    await releaseHold(tx, session.id);
  });
  const w2 = await prisma.wallet.findUnique({ where: { userId: user.id } });
  assert.equal(w2!.heldAmount, 0, "idempotent — không decrement 2 lần");
});
