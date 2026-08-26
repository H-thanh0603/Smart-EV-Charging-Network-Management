// Phase C regression: exclusion constraint chống double-book + index integrity
import { test, describe, before } from "node:test";
import assert from "node:assert";
import { resetDb, seedUser, seedStation, seedSlot } from "./helpers";
import { prisma } from "../src/lib/prisma";

const in1h = () => new Date(Date.now() + 3600_000);
const in2h = () => new Date(Date.now() + 7200_000);
const in90m = () => new Date(Date.now() + 5400_000); // chồng lấn với [1h, 2h]

describe("Phase C: reservation_no_overlap (exclusion constraint)", () => {
  before(async () => {
    await resetDb();
  });

  test("Đặt chồng khung giờ cùng slot ACTIVE → DB từ chối (23P01)", async () => {
    const user = await seedUser({ email: "c-a@test.com" });
    const station = await seedStation();
    const slot = await seedSlot(station.id);
    await prisma.reservation.create({
      data: { userId: user.id, slotId: slot.id, startTime: in1h(), endTime: in2h(), status: "PENDING" },
    });
    await assert.rejects(
      prisma.reservation.create({
        data: { userId: user.id, slotId: slot.id, startTime: in90m(), endTime: new Date(Date.now() + 3 * 3600_000), status: "PENDING" },
      }),
      /exclusion/i,
      "constraint phải chặn overlap"
    );
  });

  test("2 request song song cùng đặt 1 khung giờ → đúng 1 thành công", async () => {
    const u1 = await seedUser({ email: "c-b@test.com" });
    const u2 = await seedUser({ email: "c-c@test.com" });
    const station = await seedStation();
    const slot = await seedSlot(station.id);
    const results = await Promise.allSettled([
      prisma.reservation.create({ data: { userId: u1.id, slotId: slot.id, startTime: in1h(), endTime: in2h(), status: "PENDING" } }),
      prisma.reservation.create({ data: { userId: u2.id, slotId: slot.id, startTime: in1h(), endTime: in2h(), status: "PENDING" } }),
    ]);
    const ok = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");
    assert.equal(ok.length, 1, "chỉ 1 booking được chấp nhận");
    assert.equal(rejected.length, 1);
  });

  test("CANCELLED được chồng lấn tự do; khác slot không bị chặn", async () => {
    const user = await seedUser({ email: "c-d@test.com" });
    const station = await seedStation();
    const slotA = await seedSlot(station.id);
    const slotB = await prisma.slot.create({
      data: { slotNumber: "A2", connectorType: "CCS2", powerKw: 60, status: "AVAILABLE", stationId: station.id },
    });
    // CANCELLED chồng lên PENDING → hợp lệ
    const cancelled = await prisma.reservation.create({
      data: { userId: user.id, slotId: slotA.id, startTime: in1h(), endTime: in2h(), status: "CANCELLED" },
    });
    assert.ok(cancelled.id);
    // Slot khác cùng giờ → hợp lệ
    const otherSlot = await prisma.reservation.create({
      data: { userId: user.id, slotId: slotB.id, startTime: in1h(), endTime: in2h(), status: "PENDING" },
    });
    assert.ok(otherSlot.id);
  });

  test("Index mới tồn tại trong DB", async () => {
    const res = await prisma.$queryRaw<{ indexname: string }[]>`
      SELECT indexname FROM pg_indexes
      WHERE indexname IN (
        'Reservation_userId_startTime_idx',
        'Slot_stationId_idx',
        'WalletTransaction_paymentId_idx',
        'VoucherUsage_voucherId_userId_idx'
      )`;
    assert.equal(res.length, 4, `thiếu index: ${res.map((r) => r.indexname).join(", ")}`);
  });
});
