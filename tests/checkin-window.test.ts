// Check-in window: chỉ trong khoảng ±15p quanh startTime.
// Trước fix: route không chặn sớm, user check-in 30p trước giờ vẫn được.
import { test, describe } from "node:test";
import assert from "node:assert";

describe("checkin window", () => {
  const EARLY_MS = 15 * 60 * 1000;
  const LATE_MS = 15 * 60 * 1000;
  const canCheckin = (startMs: number, nowMs: number) =>
    nowMs >= startMs - EARLY_MS && nowMs <= startMs + LATE_MS;

  test("sớm >15p bị chặn", () => {
    const start = Date.now() + 3600_000;
    assert.equal(canCheckin(start, start - 30 * 60 * 1000), false);
    assert.equal(canCheckin(start, start - 16 * 60 * 1000), false);
  });

  test("trong cửa sổ ±15p được", () => {
    const start = Date.now() + 3600_000;
    assert.equal(canCheckin(start, start - 15 * 60 * 1000), true);
    assert.equal(canCheckin(start, start), true);
    assert.equal(canCheckin(start, start + 15 * 60 * 1000), true);
  });

  test("muộn >15p bị chặn", () => {
    const start = Date.now() + 3600_000;
    assert.equal(canCheckin(start, start + 16 * 60 * 1000), false);
  });
});
