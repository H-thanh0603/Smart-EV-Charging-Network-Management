// Route-level integration tests for POST /api/reservations/[id]/checkin
// Replaces the previous inline-function test with real route handler execution against PostgreSQL.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { POST as checkinPost } from "../src/app/api/reservations/[id]/checkin/route";
import { prisma } from "../src/lib/prisma";
import { resetDb, seedUser, seedStation, seedSlot, seedTariff, authRequest } from "./helpers";

async function seedReservationScenario(offsetMinutesFromNow: number, balance = 200_000) {
  await resetDb();
  const user = await seedUser({ email: `driver-${Date.now()}-${Math.random()}@test.com` });
  await prisma.wallet.create({ data: { userId: user.id, balance } });
  const station = await seedStation();
  const slot = await seedSlot(station.id);
  await seedTariff();
  const startTime = new Date(Date.now() + offsetMinutesFromNow * 60_000);
  const endTime = new Date(startTime.getTime() + 60 * 60_000);
  const reservation = await prisma.reservation.create({
    data: { userId: user.id, slotId: slot.id, startTime, endTime, status: "PENDING" },
  });
  return { user, station, slot, reservation };
}

describe("POST /api/reservations/[id]/checkin (route integration)", () => {
  test("sớm >15p bị route chặn 400", async () => {
    const { user, reservation } = await seedReservationScenario(30);
    const req = authRequest(`http://localhost/api/reservations/${reservation.id}/checkin`, user, { method: "POST" });
    const res = await checkinPost(req, { params: Promise.resolve({ id: reservation.id }) });
    assert.equal(res.status, 400);
    const still = await prisma.reservation.findUnique({ where: { id: reservation.id } });
    assert.equal(still?.status, "PENDING");
  });

  test("muộn >15p bị chặn 400 và tự động CANCELLED", async () => {
    const { user, reservation } = await seedReservationScenario(-20);
    const req = authRequest(`http://localhost/api/reservations/${reservation.id}/checkin`, user, { method: "POST" });
    const res = await checkinPost(req, { params: Promise.resolve({ id: reservation.id }) });
    assert.equal(res.status, 400);
    const updated = await prisma.reservation.findUnique({ where: { id: reservation.id } });
    assert.equal(updated?.status, "CANCELLED");
  });

  test("trong cửa sổ ±15p: check-in thành công, tạo session + hold + slot OCCUPIED; song song chỉ 1 thành công", async () => {
    const { user, slot, reservation } = await seedReservationScenario(0);
    const call = () =>
      checkinPost(
        authRequest(`http://localhost/api/reservations/${reservation.id}/checkin`, user, { method: "POST" }),
        { params: Promise.resolve({ id: reservation.id }) }
      );

    const [r1, r2] = await Promise.all([call(), call()]);
    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    assert.equal(statuses[0], 200);
    assert.ok(statuses[1] === 400 || statuses[1] === 409, `expected 400/409, got ${statuses[1]}`);

    const sessions = await prisma.chargingSession.findMany({ where: { reservationId: reservation.id } });
    assert.equal(sessions.length, 1);
    const holds = await prisma.walletHold.findMany({ where: { userId: user.id, status: "ACTIVE" } });
    assert.equal(holds.length, 1);
    const freshSlot = await prisma.slot.findUnique({ where: { id: slot.id } });
    assert.equal(freshSlot?.status, "OCCUPIED");
  });

  test("ADMIN check-in hộ: giữ cọc & gán phiên cho chủ reservation (không phải admin)", async () => {
    const { user: driver, reservation } = await seedReservationScenario(0, 200_000);
    const admin = await seedUser({ email: "admin-checkin@test.com", role: "ADMIN" });
    await prisma.wallet.create({ data: { userId: admin.id, balance: 500_000 } });

    const req = authRequest(`http://localhost/api/reservations/${reservation.id}/checkin`, admin, { method: "POST" });
    const res = await checkinPost(req, { params: Promise.resolve({ id: reservation.id }) });
    assert.equal(res.status, 200);

    const session = await prisma.chargingSession.findFirst({ where: { reservationId: reservation.id } });
    assert.equal(session?.userId, driver.id);
    const adminWallet = await prisma.wallet.findUnique({ where: { userId: admin.id } });
    const driverWallet = await prisma.wallet.findUnique({ where: { userId: driver.id } });
    assert.equal(adminWallet?.heldAmount, 0, "admin wallet must not be held");
    assert.ok((driverWallet?.heldAmount ?? 0) > 0, "driver wallet must hold preauth");
  });
});
