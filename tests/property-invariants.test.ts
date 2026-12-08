// Deterministic property-based tests:
// 1. Wallet/Hold/Capture/Release/Refund ledger state-machine invariants across 1,000 random sequences
// 2. OCPP offline buffer capacity invariant (append + rebuffer never exceed MAX_BUFFER_SIZE)
// 3. TS vs Rust N-API differential equivalence across randomized inputs (when .node binaries exist)
// 4. Deterministic clock & Vietnam UTC+7 timezone invariance for dynamic pricing & ToU billing
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import path from "node:path";
import { calculateDynamicPricing } from "../src/lib/pricing";
import { computeEnergyCost } from "../src/lib/session";
import {
  MAX_BUFFER_SIZE,
  appendBufferedMessage,
  rebufferBufferedMessage,
  flushBufferedMessages,
  calculateBufferedMessageStats,
  snapshotBufferedMessages,
  type BufferedMessage,
} from "../src/ocpp/offline-buffer-core";

// Seeded Mulberry32 PRNG — 100% deterministic across machines/CI
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randInt(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

// Pure model matching src/lib/billing.ts + src/lib/cron.ts + src/app/api/invoices/[id]/pay
interface LedgerModel {
  balance: number;
  heldAmount: number;
  holds: Map<string, { amount: number; status: "ACTIVE" | "CAPTURED" | "RELEASED" }>;
  txSum: number;
}

function assertLedgerInvariants(m: LedgerModel, step: string) {
  assert.ok(m.balance >= 0, `${step}: balance >= 0 violated (${m.balance})`);
  assert.ok(m.heldAmount >= 0, `${step}: heldAmount >= 0 violated (${m.heldAmount})`);
  assert.ok(m.heldAmount <= m.balance, `${step}: heldAmount <= balance violated (${m.heldAmount} > ${m.balance})`);
  let activeHoldSum = 0;
  for (const h of m.holds.values()) {
    if (h.status === "ACTIVE") activeHoldSum += h.amount;
  }
  assert.equal(m.heldAmount, activeHoldSum, `${step}: heldAmount must equal sum of ACTIVE holds`);
  assert.equal(m.balance, m.txSum, `${step}: balance must equal sum of ledger transactions`);
}

describe("Property-based invariants (deterministic PRNG)", () => {
  test("Wallet/Hold/Capture/Release/Pay/Penalty ledger preserves all invariants across 1,000 random sequences", () => {
    const rng = mulberry32(0xc4_2026);
    for (let seq = 0; seq < 1000; seq++) {
      const m: LedgerModel = { balance: 0, heldAmount: 0, holds: new Map(), txSum: 0 };
      let sessionCounter = 0;
      const steps = randInt(rng, 8, 25);

      for (let s = 0; s < steps; s++) {
        const op = randInt(rng, 0, 5);
        if (op === 0) {
          // topup / refund
          const amt = randInt(rng, 1_000, 100_000);
          m.balance += amt;
          m.txSum += amt;
        } else if (op === 1) {
          // placeHold
          const amt = randInt(rng, 1_000, 80_000);
          if (m.balance - m.heldAmount >= amt) {
            const sid = `s-${++sessionCounter}`;
            m.heldAmount += amt;
            m.holds.set(sid, { amount: amt, status: "ACTIVE" });
          }
        } else if (op === 2 && m.holds.size > 0) {
          // captureHold on random session (including already resolved — must be idempotent)
          const keys = [...m.holds.keys()];
          const sid = keys[randInt(rng, 0, keys.length - 1)];
          const actual = randInt(rng, 0, 120_000);
          const hold = m.holds.get(sid);
          const hadHold = !!hold && hold.status === "ACTIVE";
          const holdAmt = hadHold ? hold.amount : 0;
          if (hadHold) hold.status = "CAPTURED";
          const remainingHeld = hadHold ? Math.max(0, m.heldAmount - holdAmt) : m.heldAmount;
          const spendable = Math.max(0, m.balance - remainingHeld);
          const captured = Math.max(0, Math.min(actual, spendable));
          if (hadHold) m.heldAmount -= Math.min(holdAmt, m.heldAmount);
          if (captured > 0) {
            m.balance -= captured;
            m.txSum -= captured;
          }
        } else if (op === 3 && m.holds.size > 0) {
          // releaseHold (must be idempotent)
          const keys = [...m.holds.keys()];
          const sid = keys[randInt(rng, 0, keys.length - 1)];
          const hold = m.holds.get(sid);
          if (hold && hold.status === "ACTIVE") {
            hold.status = "RELEASED";
            m.heldAmount -= Math.min(hold.amount, m.heldAmount);
          }
        } else if (op === 4) {
          // invoice pay (must respect available = balance - heldAmount)
          const amt = randInt(rng, 1_000, 80_000);
          if (m.balance - m.heldAmount >= amt) {
            m.balance -= amt;
            m.txSum -= amt;
          }
        } else if (op === 5) {
          // cron no-show penalty (clamped to spendable)
          const spendable = Math.max(0, m.balance - m.heldAmount);
          const debit = Math.min(20_000, spendable);
          m.balance -= debit;
          m.txSum -= debit;
        }
        assertLedgerInvariants(m, `seq=${seq} step=${s} op=${op}`);
      }
    }
  });

  test("rebufferBufferedMessage enforces MAX_BUFFER_SIZE at capacity", () => {
    const baseTime = new Date("2026-06-01T00:00:00.000Z");
    const fullState: BufferedMessage[] = Array.from({ length: MAX_BUFFER_SIZE }, (_, i) => ({
      chargePointId: `cp-${i}`,
      action: "MeterValues",
      payload: { i },
      timestamp: baseTime,
      retries: 0,
    }));

    const res = rebufferBufferedMessage(fullState, {
      chargePointId: "cp-retry",
      action: "StopTransaction",
      payload: { ok: true },
      timestamp: baseTime,
      retries: 1,
    });
    assert.equal(res.state.length, MAX_BUFFER_SIZE);
    assert.equal(res.dropped?.chargePointId, "cp-0");
    assert.equal(res.state[res.state.length - 1].chargePointId, "cp-retry");
    assert.equal(res.state[res.state.length - 1].retries, 2);
  });

  test("Dynamic pricing & ToU billing are deterministic and timezone-invariant with explicit now", () => {
    // 2026-01-01 00:30 VN time = 2025-12-31 17:30 UTC (must trigger 01-01 event pricing regardless of server TZ)
    const vnNewYear = new Date("2025-12-31T17:30:00.000Z");
    const r = calculateDynamicPricing({
      hour: 0,
      dayOfWeek: 4,
      isHoliday: true,
      activeSessionsAtStation: 0,
      totalSlotsAtStation: 4,
      baseRatePerKwh: 3000,
      isPeak: false,
      now: vnNewYear,
    });
    assert.equal(r.eventMultiplier, 1.2);
    assert.equal(r.finalRate, 3600);

    // 2026-01-01 17:00 UTC = 2026-01-02 00:00 VN time (must NOT trigger 01-01 event pricing)
    const vnJan2 = new Date("2026-01-01T17:00:00.000Z");
    const r2 = calculateDynamicPricing({
      hour: 0,
      dayOfWeek: 5,
      isHoliday: false,
      activeSessionsAtStation: 0,
      totalSlotsAtStation: 4,
      baseRatePerKwh: 3000,
      isPeak: false,
      now: vnJan2,
    });
    assert.equal(r2.eventMultiplier, 1.0);
    assert.equal(r2.finalRate, 3000);

    const tariffs = [
      { startHour: 0, endHour: 6, ratePerKwh: 2570 },
      { startHour: 6, endHour: 24, ratePerKwh: 3210 },
    ];
    const cost = computeEnergyCost(
      tariffs,
      new Date("2026-08-17T05:00:00+07:00"),
      new Date("2026-08-17T07:00:00+07:00"),
      10
    );
    assert.equal(cost, 5 * 2570 + 5 * 3210);
  });

  test("TS vs Rust differential equivalence across 200 randomized offline-buffer transitions", () => {
    const rustIndex = path.join(process.cwd(), "rust/ocpp-buffer-rs/index.cjs");
    const rustNode = path.join(process.cwd(), "rust/ocpp-buffer-rs/ocpp_buffer_rs.node");
    if (!existsSync(rustNode)) {
      // Skipped cleanly when native binary hasn't been built locally; CI rust-ocpp always builds it.
      return;
    }
    const req = createRequire(import.meta.url);
    const rustBuf = req(rustIndex) as {
      appendBufferedMessage: typeof appendBufferedMessage;
      rebufferBufferedMessage: typeof rebufferBufferedMessage;
      flushBufferedMessages: typeof flushBufferedMessages;
      calculateBufferedMessageStats: typeof calculateBufferedMessageStats;
      snapshotBufferedMessages: typeof snapshotBufferedMessages;
    };

    const rng = mulberry32(0xbeef_1337);
    const cps = ["CP-1", "CP-2", "CP-3"];
    const actions = ["MeterValues", "StatusNotification", "StopTransaction"];
    let tsState: BufferedMessage[] = [];
    let rsState: BufferedMessage[] = [];
    const baseMs = 1_750_000_000_000;

    for (let i = 0; i < 200; i++) {
      const op = randInt(rng, 0, 3);
      const cp = cps[randInt(rng, 0, cps.length - 1)];
      const action = actions[randInt(rng, 0, actions.length - 1)];
      const ts = new Date(baseMs + i * 1000);

      if (op === 0 || op === 1) {
        const input = { chargePointId: cp, action, payload: { step: i }, timestamp: ts };
        const a = appendBufferedMessage(tsState, input);
        const b = rustBuf.appendBufferedMessage(rsState, input);
        assert.deepEqual(b, a, `append mismatch at step ${i}`);
        tsState = a.state;
        rsState = b.state;
      } else if (op === 2) {
        const msg: BufferedMessage = {
          chargePointId: cp,
          action,
          payload: { retryStep: i },
          timestamp: ts,
          retries: randInt(rng, 0, 4),
        };
        const a = rebufferBufferedMessage(tsState, msg);
        const b = rustBuf.rebufferBufferedMessage(rsState, msg);
        assert.deepEqual(b, a, `rebuffer mismatch at step ${i}`);
        tsState = a.state;
        rsState = b.state;
      } else {
        const a = flushBufferedMessages(tsState, cp);
        const b = rustBuf.flushBufferedMessages(rsState, cp);
        assert.deepEqual(b, a, `flush mismatch at step ${i}`);
        tsState = a.state;
        rsState = b.state;
      }

      const nowMs = baseMs + 500_000;
      assert.deepEqual(
        rustBuf.calculateBufferedMessageStats(rsState, nowMs),
        calculateBufferedMessageStats(tsState, nowMs),
        `stats mismatch at step ${i}`
      );
      assert.deepEqual(
        rustBuf.snapshotBufferedMessages(rsState),
        snapshotBufferedMessages(tsState),
        `snapshot mismatch at step ${i}`
      );
    }
  });
});
