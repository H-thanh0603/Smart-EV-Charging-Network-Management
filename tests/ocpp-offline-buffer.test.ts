import { test } from "node:test";
import assert from "node:assert/strict";
import {
  appendBufferedMessage,
  calculateBufferedMessageStats,
  flushBufferedMessages,
  rebufferBufferedMessage,
  snapshotBufferedMessages,
  MAX_BUFFER_SIZE,
  type BufferedMessage,
} from "../src/ocpp/offline-buffer-core";

function message(chargePointId: string, action = "Heartbeat", retries = 0): BufferedMessage {
  return {
    chargePointId,
    action,
    payload: { source: "test" },
    timestamp: new Date("2024-01-01T00:00:00.000Z"),
    retries,
  };
}

test("appendBufferedMessage appends without mutating input state", () => {
  const initial = [message("CP-1")];
  const result = appendBufferedMessage(initial, {
    chargePointId: "CP-2",
    action: "StatusNotification",
    payload: { connectorId: 1 },
    timestamp: new Date("2024-01-01T00:00:01.000Z"),
  });

  assert.equal(initial.length, 1);
  assert.equal(result.dropped, null);
  assert.equal(result.state.length, 2);
  assert.equal(result.state[1].retries, 0);
  assert.equal(result.state[1].action, "StatusNotification");
});

test("appendBufferedMessage evicts the oldest message at capacity", () => {
  const initial = Array.from({ length: MAX_BUFFER_SIZE }, (_, i) => message(`CP-${i}`, `A-${i}`));
  const result = appendBufferedMessage(initial, {
    chargePointId: "CP-new",
    action: "BootNotification",
    payload: {},
    timestamp: new Date("2024-01-01T00:00:02.000Z"),
  });

  assert.equal(result.state.length, MAX_BUFFER_SIZE);
  assert.equal(result.dropped?.action, "A-0");
  assert.equal(result.state[0].action, "A-1");
  assert.equal(result.state.at(-1)?.chargePointId, "CP-new");
});

test("flushBufferedMessages removes only the requested charge point and preserves order", () => {
  const a1 = { ...message("CP-A"), action: "A1" };
  const b1 = { ...message("CP-B"), action: "B1" };
  const a2 = { ...message("CP-A"), action: "A2" };
  const result = flushBufferedMessages([a1, b1, a2], "CP-A");

  assert.deepEqual(result.messages.map((m) => m.action), ["A1", "A2"]);
  assert.deepEqual(result.state.map((m) => m.action), ["B1"]);
});

test("rebufferBufferedMessage increments retries immutably and drops after max retries", () => {
  const original = message("CP-A", "StartTransaction", 2);
  const accepted = rebufferBufferedMessage([], original);

  assert.equal(original.retries, 2);
  assert.equal(accepted.dropped, null);
  assert.equal(accepted.state[0].retries, 3);

  const rejected = rebufferBufferedMessage([], accepted.state[0]);
  assert.equal(rejected.state.length, 0);
  assert.equal(rejected.dropped?.retries, 3);
});

test("calculateBufferedMessageStats aggregates actions and oldest age", () => {
  const older = message("CP-A", "Heartbeat");
  older.timestamp = new Date("2024-01-01T00:00:00.000Z");
  const newer = message("CP-B", "Heartbeat");
  newer.timestamp = new Date("2024-01-01T00:04:00.000Z");
  const other = message("CP-C", "MeterValues");
  other.timestamp = new Date("2024-01-01T00:02:00.000Z");

  const stats = calculateBufferedMessageStats(
    [newer, older, other],
    Date.parse("2024-01-01T00:05:00.000Z")
  );

  assert.equal(stats.size, 3);
  assert.equal(stats.oldestMs, 300_000);
  assert.deepEqual(stats.byAction, { Heartbeat: 2, MeterValues: 1 });
});

test("snapshotBufferedMessages caps persisted entries", () => {
  const initial = Array.from({ length: 1_001 }, (_, i) => message(`CP-${i}`));
  assert.equal(snapshotBufferedMessages(initial).length, 1_000);
  assert.equal(initial.length, 1_001);
});

test("offline buffer adapter preserves Date messages through the core transitions", async () => {
  process.env.DATABASE_URL ??= "postgresql://user:pass@localhost:5432/ev_charging_test";
  const adapter = await import("../src/ocpp/offline-buffer");

  adapter.flushBuffer("CP-adapter");
  adapter.bufferMessage("CP-adapter", "Heartbeat", { source: "adapter-test" });

  const beforeFlush = adapter.getBufferStats();
  assert.equal(beforeFlush.size, 1);
  assert.deepEqual(beforeFlush.byAction, { Heartbeat: 1 });

  const flushed = adapter.flushBuffer("CP-adapter");
  assert.equal(flushed.length, 1);
  assert.equal(flushed[0].timestamp instanceof Date, true);
  assert.equal(adapter.getBufferStats().size, 0);

  adapter.rebufferMessage(flushed[0]);
  const rebuffered = adapter.flushBuffer("CP-adapter");
  assert.equal(rebuffered.length, 1);
  assert.equal(rebuffered[0].retries, 1);
});
