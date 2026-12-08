// Route-level integration tests for /api/admin/disputes & /api/invoices/[id]/refund
// Covers real payout execution, parallel double-refund race, and cross-endpoint refund protection.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { POST as createDispute, PUT as updateDispute } from "../src/app/api/admin/disputes/route";
import { POST as refundInvoice } from "../src/app/api/invoices/[id]/refund/route";
import { prisma } from "../src/lib/prisma";
import { resetDb, seedUser, seedStation, seedSlot, authRequest } from "./helpers";

describe("PUT /api/admin/disputes & POST /api/invoices/[id]/refund (route integration)", () => {
  test("REFUNDED qua route cộng ví đúng 1 lần kể cả khi 2 admin duyệt song song + chặn refund lặp qua /invoices/[id]/refund", async () => {
    await resetDb();
    const customer = await seedUser({ email: "cust-disp@test.com", role: "CUSTOMER" });
    const admin = await seedUser({ email: "admin-disp@test.com", role: "ADMIN" });
    const station = await seedStation();
    const slot = await seedSlot(station.id);
    const session = await prisma.chargingSession.create({
      data: { userId: customer.id, slotId: slot.id, startTime: new Date(), endTime: new Date(), status: "COMPLETED", energyKwh: 10 },
    });
    const invoice = await prisma.invoice.create({
      data: { sessionId: session.id, userId: customer.id, energyKwh: 10, subtotal: 50_000, amount: 50_000, status: "PAID", paidAt: new Date() },
    });

    // Customer opens dispute linked to invoice
    const createRes = await createDispute(
      authRequest("http://localhost/api/admin/disputes", customer, {
        method: "POST",
        body: {
          sessionId: session.id,
          invoiceId: invoice.id,
          category: "PAYMENT_ERROR",
          description: "Bị trừ tiền sai khi thanh toán phiên sạc",
        },
      })
    );
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()) as { id: string };

    // Move OPEN -> UNDER_REVIEW -> RESOLUTION (real dispute state machine)
    for (const nextStatus of ["UNDER_REVIEW", "RESOLUTION"]) {
      const stepRes = await updateDispute(
        authRequest("http://localhost/api/admin/disputes", admin, {
          method: "PUT",
          body: { id: created.id, status: nextStatus },
        })
      );
      assert.equal(stepRes.status, 200);
    }

    // Two concurrent admin PUTs attempting to REFUND the same dispute
    const refundCall = () =>
      updateDispute(
        authRequest("http://localhost/api/admin/disputes", admin, {
          method: "PUT",
          body: { id: created.id, status: "REFUNDED", refundAmount: 50_000, resolution: "Hoàn tiền" },
        })
      );
    const [r1, r2] = await Promise.all([refundCall(), refundCall()]);
    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    assert.equal(statuses[0], 200);
    assert.ok(statuses[1] === 400 || statuses[1] === 409, `expected 400/409, got ${statuses[1]}`);

    const wallet = await prisma.wallet.findUnique({ where: { userId: customer.id } });
    assert.equal(wallet?.balance, 50_000, "parallel dispute refund must credit exactly once");
    const txs = await prisma.walletTransaction.findMany({ where: { userId: customer.id, type: "REFUND" } });
    assert.equal(txs.length, 1);

    // Cross-endpoint check: invoice is now REFUNDED, so POST /invoices/[id]/refund must reject
    const secondRefund = await refundInvoice(
      authRequest(`http://localhost/api/invoices/${invoice.id}/refund`, admin, { method: "POST" }),
      { params: Promise.resolve({ id: invoice.id }) }
    );
    assert.equal(secondRefund.status, 400);

    // Non-admin must get 403 even for a non-existent invoice ID (no ID enumeration)
    const nonAdminRes = await refundInvoice(
      authRequest("http://localhost/api/invoices/does-not-exist/refund", customer, { method: "POST" }),
      { params: Promise.resolve({ id: "does-not-exist" }) }
    );
    assert.equal(nonAdminRes.status, 403);
  });

  test("COMPENSATED 600 điểm qua route: BRONZE lên SILVER + ghi LoyaltyTransaction", async () => {
    await resetDb();
    const customer = await seedUser({ email: "cust-comp@test.com", role: "CUSTOMER", loyaltyPoints: 0 });
    const admin = await seedUser({ email: "admin-comp@test.com", role: "ADMIN" });

    const createRes = await createDispute(
      authRequest("http://localhost/api/admin/disputes", customer, {
        method: "POST",
        body: { category: "STATION_OFFLINE", description: "Trụ sạc ngoại tuyến khi tới check-in" },
      })
    );
    assert.equal(createRes.status, 201);
    const { id } = (await createRes.json()) as { id: string };

    for (const nextStatus of ["UNDER_REVIEW", "RESOLUTION"]) {
      const stepRes = await updateDispute(
        authRequest("http://localhost/api/admin/disputes", admin, {
          method: "PUT",
          body: { id, status: nextStatus },
        })
      );
      assert.equal(stepRes.status, 200);
    }
    const compRes = await updateDispute(
      authRequest("http://localhost/api/admin/disputes", admin, {
        method: "PUT",
        body: { id, status: "COMPENSATED", compensationPoints: 600, resolution: "Tặng điểm đền bù" },
      })
    );
    assert.equal(compRes.status, 200);

    const fresh = await prisma.user.findUnique({ where: { id: customer.id } });
    assert.equal(fresh?.loyaltyPoints, 600);
    assert.equal(fresh?.loyaltyTier, "SILVER");
    const txs = await prisma.loyaltyTransaction.findMany({ where: { userId: customer.id, type: "EARN" } });
    assert.equal(txs.length, 1);
  });
});
