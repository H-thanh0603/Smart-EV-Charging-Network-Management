// End-to-end route & concurrency integration tests for money-path invariants:
// 1. Invoice pay respects Wallet.heldAmount & handles parallel pay safely
// 2. VNPay IPN + Return parallel race credits wallet once and rejects late FAILED overwrite
// 3. cronTick parallel race cancels + penalizes once while keeping Wallet.balance >= 0
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { POST as payInvoice } from "../src/app/api/invoices/[id]/pay/route";
import { GET as vnpayIpn } from "../src/app/api/payments/vnpay/ipn/route";
import { GET as vnpayReturn } from "../src/app/api/payments/vnpay/return/route";
import { buildVNPayUrl } from "../src/lib/vnpay";
import { cronTick } from "../src/lib/cron";
import { prisma } from "../src/lib/prisma";
import { resetDb, seedUser, seedStation, seedSlot, authRequest } from "./helpers";

process.env.VNPAY_TMN_CODE = "TESTCODE";
process.env.VNPAY_HASH_SECRET = "testsecret123";

describe("Money-loop & concurrency integration", () => {
  test("POST /api/invoices/[id]/pay chặn tiêu lẹm heldAmount + chỉ trừ 1 lần khi gọi song song", async () => {
    await resetDb();
    const user = await seedUser({ email: "pay-hold@test.com" });
    await prisma.wallet.create({ data: { userId: user.id, balance: 100_000, heldAmount: 80_000 } });
    const station = await seedStation();
    const slot = await seedSlot(station.id);
    const session = await prisma.chargingSession.create({
      data: { userId: user.id, slotId: slot.id, startTime: new Date(), endTime: new Date(), status: "COMPLETED", energyKwh: 10 },
    });
    const invoice = await prisma.invoice.create({
      data: { sessionId: session.id, userId: user.id, energyKwh: 10, subtotal: 50_000, amount: 50_000, status: "UNPAID" },
    });

    // Available = 20k < 50k invoice → must reject (400)
    const blockedRes = await payInvoice(
      authRequest(`http://localhost/api/invoices/${invoice.id}/pay`, user, { method: "POST", body: { method: "wallet" } }),
      { params: Promise.resolve({ id: invoice.id }) }
    );
    assert.equal(blockedRes.status, 400);

    // Top up wallet so available = 120k, then fire 2 parallel pay requests
    await prisma.wallet.update({ where: { userId: user.id }, data: { balance: 200_000 } });
    const call = () =>
      payInvoice(
        authRequest(`http://localhost/api/invoices/${invoice.id}/pay`, user, { method: "POST", body: { method: "wallet" } }),
        { params: Promise.resolve({ id: invoice.id }) }
      );
    const [r1, r2] = await Promise.all([call(), call()]);
    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    assert.deepEqual(statuses, [200, 400]);

    const wallet = await prisma.wallet.findUnique({ where: { userId: user.id } });
    assert.equal(wallet?.balance, 150_000);
    assert.equal(wallet?.heldAmount, 80_000);
  });

  test("VNPay IPN + Return song song chỉ cộng ví 1 lần và FAILED đến muộn không ghi đè SUCCESS", async () => {
    await resetDb();
    const user = await seedUser({ email: "vnpay-race@test.com" });
    await prisma.wallet.create({ data: { userId: user.id, balance: 10_000 } });
    const txnRef = `TXN${Date.now()}`;
    await prisma.payment.create({
      data: { userId: user.id, amount: 100_000, provider: "VNPAY", status: "PENDING", txnRef },
    });

    // Build signed params matching VNPay success (vnp_ResponseCode=00)
    const baseUrl = buildVNPayUrl({ txnRef, amount: 100_000, orderInfo: "Topup", ipAddr: "127.0.0.1" });
    const qsObj = Object.fromEntries(new URLSearchParams(baseUrl.split("?")[1]));
    delete qsObj.vnp_SecureHash;
    delete qsObj.vnp_SecureHashType;
    qsObj.vnp_ResponseCode = "00";
    qsObj.vnp_BankCode = "NCB";
    qsObj.vnp_BankTranNo = "BT001";
    const crypto = await import("node:crypto");
    const sign = (params: Record<string, string>) => {
      const sorted = Object.keys(params).sort().map((k) => `${k}=${encodeURIComponent(params[k]).replace(/%20/g, "+")}`).join("&");
      return crypto.createHmac("sha512", "testsecret123").update(sorted).digest("hex");
    };
    const okParams = { ...qsObj, vnp_SecureHash: sign(qsObj) };
    const okQs = new URLSearchParams(okParams).toString();

    const [ipnRes, retRes] = await Promise.all([
      vnpayIpn(new NextRequest(`http://localhost/api/payments/vnpay/ipn?${okQs}`)),
      vnpayReturn(new NextRequest(`http://localhost/api/payments/vnpay/return?${okQs}`)),
    ]);
    assert.equal(ipnRes.status, 200);
    assert.equal(retRes.status, 307);

    const wallet = await prisma.wallet.findUnique({ where: { userId: user.id } });
    assert.equal(wallet?.balance, 110_000, "concurrent IPN + Return must credit wallet exactly once");

    // Out-of-order FAILED IPN must NOT regress Payment.status from SUCCESS to FAILED
    const failObj = { ...qsObj, vnp_ResponseCode: "24" };
    const failParams = { ...failObj, vnp_SecureHash: sign(failObj) };
    const failQs = new URLSearchParams(failParams).toString();
    await vnpayIpn(new NextRequest(`http://localhost/api/payments/vnpay/ipn?${failQs}`));

    const payment = await prisma.payment.findUnique({ where: { txnRef } });
    assert.equal(payment?.status, "SUCCESS");
  });

  test("cronTick song song hủy + phạt no-show đúng 1 lần và không làm ví âm", async () => {
    await resetDb();
    const uRich = await seedUser({ email: "noshow-rich@test.com" });
    const uZero = await seedUser({ email: "noshow-zero@test.com" });
    await prisma.wallet.create({ data: { userId: uRich.id, balance: 50_000 } });
    await prisma.wallet.create({ data: { userId: uZero.id, balance: 5_000 } });
    const station = await seedStation();
    const s1 = await seedSlot(station.id, { slotNumber: "C1" });
    const s2 = await seedSlot(station.id, { slotNumber: "C2" });
    const pastStart = new Date(Date.now() - 30 * 60_000);
    const pastEnd = new Date(pastStart.getTime() + 60 * 60_000);

    await prisma.reservation.create({ data: { userId: uRich.id, slotId: s1.id, startTime: pastStart, endTime: pastEnd, status: "PENDING" } });
    await prisma.reservation.create({ data: { userId: uZero.id, slotId: s2.id, startTime: pastStart, endTime: pastEnd, status: "PENDING" } });

    const [t1, t2] = await Promise.all([cronTick(), cronTick()]);
    assert.equal(t1.cancelled + t2.cancelled, 2);

    const wRich = await prisma.wallet.findUnique({ where: { userId: uRich.id } });
    const wZero = await prisma.wallet.findUnique({ where: { userId: uZero.id } });
    assert.equal(wRich?.balance, 30_000, "rich user penalized 20k exactly once");
    assert.equal(wZero?.balance, 0, "low-balance user clamped at 0 (never negative)");
  });
});
