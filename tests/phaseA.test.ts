// Route-level regression tests Phase A: real checkin guard + parallel loyalty redeem route + reservation bounds
import { test, describe, before } from "node:test";
import assert from "node:assert/strict";
import { POST as checkinPost } from "../src/app/api/reservations/[id]/checkin/route";
import { POST as redeemPost } from "../src/app/api/loyalty/redeem/route";
import { reservationSchema } from "../src/lib/validation";
import { resetDb, seedUser, seedStation, seedSlot, authRequest } from "./helpers";
import { prisma } from "../src/lib/prisma";

describe("Phase A route regressions", () => {
  before(async () => {
    await resetDb();
  });

  test("POST /api/reservations/[id]/checkin: reservation đã CANCELLED bị từ chối 400", async () => {
    const user = await seedUser({ email: "c1@test.com" });
    const station = await seedStation();
    const slot = await seedSlot(station.id);
    const res = await prisma.reservation.create({
      data: {
        userId: user.id,
        slotId: slot.id,
        startTime: new Date(Date.now() + 5 * 60 * 1000),
        endTime: new Date(Date.now() + 65 * 60 * 1000),
        status: "CANCELLED",
      },
    });
    const resp = await checkinPost(
      authRequest(`http://localhost/api/reservations/${res.id}/checkin`, user, { method: "POST" }),
      { params: Promise.resolve({ id: res.id }) }
    );
    assert.equal(resp.status, 400);
    const still = await prisma.reservation.findUnique({ where: { id: res.id } });
    assert.equal(still?.status, "CANCELLED");
  });

  test("POST /api/loyalty/redeem: 2 request song song 200 điểm trên 250 điểm → chỉ 1 thành công, không âm", async () => {
    const user = await seedUser({ email: "r2@test.com", loyaltyPoints: 250 });
    const call = () =>
      redeemPost(
        authRequest("http://localhost/api/loyalty/redeem", user, {
          method: "POST",
          body: { points: 200 },
        })
      );

    const [r1, r2] = await Promise.all([call(), call()]);
    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    assert.deepEqual(statuses, [200, 400]);

    const fresh = await prisma.user.findUnique({ where: { id: user.id } });
    assert.equal(fresh?.loyaltyPoints, 50);
  });

  test("reservationSchema chặn đặt quá khứ / duration > 24h / đặt trước > 30 ngày", () => {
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

    const squat = reservationSchema.safeParse({
      slotId: "s1",
      startTime: "2020-01-01T00:00:00Z",
      endTime: "9999-12-31T00:00:00Z",
    });
    assert.equal(squat.success, false);
  });
});
