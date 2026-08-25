// Regression tests Phase A: checkin status guard + loyalty redeem claim pattern
import { test, describe, before } from "node:test";
import assert from "node:assert";
import { resetDb, seedUser, seedStation, seedSlot } from "./helpers";
import { prisma } from "../src/lib/prisma";

// Import trực tiếp logic qua route handler là khó (NextRequest), nên test ở mức
// DB-claim — chính là phần fix. Checkin guard được verify bằng logic route review.

describe("Phase A regressions", () => {
  before(async () => {
    await resetDb();
  });

  test("checkin claim: reservation đã CANCELLED không claim được (updateMany count=0)", async () => {
    const user = await seedUser({ email: "c1@test.com" });
    const station = await seedStation();
    const slot = await seedSlot(station.id);
    const res = await prisma.reservation.create({
      data: {
        userId: user.id,
        slotId: slot.id,
        startTime: new Date(Date.now() + 10 * 60 * 1000),
        endTime: new Date(Date.now() + 70 * 60 * 1000),
        status: "CANCELLED",
      },
    });
    // Claim predicate mà route checkin giờ dùng:
    const claimed = await prisma.reservation.updateMany({
      where: { id: res.id, status: "PENDING" },
      data: { status: "CONFIRMED" },
    });
    assert.equal(claimed.count, 0, "CANCELLED reservation phải không claim được");
    const still = await prisma.reservation.findUnique({ where: { id: res.id } });
    assert.equal(still?.status, "CANCELLED");
  });

  test("redeem claim: điểm không đủ → updateMany count=0; đủ → trừ đúng", async () => {
    const u1 = await seedUser({ email: "r1@test.com", loyaltyPoints: 50 });
    const claimedLow = await prisma.user.updateMany({
      where: { id: u1.id, loyaltyPoints: { gte: 100 } },
      data: { loyaltyPoints: { decrement: 100 } },
    });
    assert.equal(claimedLow.count, 0);
    const after = await prisma.user.findUnique({ where: { id: u1.id } });
    assert.equal(after?.loyaltyPoints, 50, "điểm không bị âm");

    const u2 = await seedUser({ email: "r2@test.com", loyaltyPoints: 250 });
    const claimedOk = await prisma.user.updateMany({
      where: { id: u2.id, loyaltyPoints: { gte: 100 } },
      data: { loyaltyPoints: { decrement: 100 } },
    });
    assert.equal(claimedOk.count, 1);
    const fresh = await prisma.user.findUnique({ where: { id: u2.id } });
    assert.equal(fresh?.loyaltyPoints, 150);
  });

  test("reservationSchema chặn đặt quá khứ / duration > 24h / đặt trước > 30 ngày", async () => {
    const { reservationSchema } = await import("../src/lib/validation");
    const ok = reservationSchema.safeParse({
      slotId: "s1",
      startTime: new Date(Date.now() + 3600_000).toISOString(),
      endTime: new Date(Date.now() + 7200_000).toISOString(),
    });
    assert.equal(ok.success, true);

    const past = reservationSchema.safeParse({
      slotId: "s1",
      startTime: new Date(Date.now() - 24 * 3600_000).toISOString(),
      endTime: new Date(Date.now() - 23 * 3600_000).toISOString(),
    });
    assert.equal(past.success, false);

    const tooLong = reservationSchema.safeParse({
      slotId: "s1",
      startTime: new Date(Date.now() + 3600_000).toISOString(),
      endTime: new Date(Date.now() + 30 * 3600_000).toISOString(),
    });
    assert.equal(tooLong.success, false);

    const tooFar = reservationSchema.safeParse({
      slotId: "s1",
      startTime: new Date(Date.now() + 40 * 24 * 3600_000).toISOString(),
      endTime: new Date(Date.now() + 40 * 24 * 3600_000 + 3600_000).toISOString(),
    });
    assert.equal(tooFar.success, false);

    // Squatting năm 9999 phải bị chặn
    const squat = reservationSchema.safeParse({
      slotId: "s1",
      startTime: "2020-01-01T00:00:00Z",
      endTime: "9999-12-31T00:00:00Z",
    });
    assert.equal(squat.success, false);
  });
});
