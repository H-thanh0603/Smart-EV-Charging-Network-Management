// >>> rust-anything: ocpp-buffer-rs is on. `rust-anything disable ../../rust/ocpp-buffer-rs` removes this block.
// eslint-disable-next-line @typescript-eslint/ban-ts-comment -- generated rust-anything bridge
// @ts-ignore
const __rustAnything_ocpp_buffer_rs = ((p) => p && p.env.RUST_ANYTHING_MODE !== 'old' && p.env.RUST_ANYTHING_UNIT_OCPP_BUFFER !== 'original' && (() => { try { const m = p.getBuiltinModule('node:module'); const at = p.getBuiltinModule('node:path').join(import.meta.dirname, "../../rust/ocpp-buffer-rs/index.cjs"); return m.createRequire(at)(at) } catch (e) { if (p.env.RUST_ANYTHING_MODE === 'new') throw e } })())(globalThis.process)
// @ts-expect-error -- rust-anything native interop assignment
if (__rustAnything_ocpp_buffer_rs) { appendBufferedMessage = __rustAnything_ocpp_buffer_rs.appendBufferedMessage; flushBufferedMessages = __rustAnything_ocpp_buffer_rs.flushBufferedMessages; rebufferBufferedMessage = __rustAnything_ocpp_buffer_rs.rebufferBufferedMessage; calculateBufferedMessageStats = __rustAnything_ocpp_buffer_rs.calculateBufferedMessageStats; snapshotBufferedMessages = __rustAnything_ocpp_buffer_rs.snapshotBufferedMessages }
// <<< rust-anything: ocpp-buffer-rs
/**
 * Pure state transitions for the OCPP offline buffer.
 *
 * This module owns the ordering, capacity, retry, aggregation, and snapshot
 * rules. It deliberately performs no logging, persistence, clock reads, or
 * mutation of its inputs; adapters can therefore test and port the behavior
 * without also porting infrastructure.
 */

export interface BufferedMessage {
  chargePointId: string;
  action: string;
  payload: unknown;
  timestamp: Date;
  retries: number;
}

export interface BufferedMessageInput {
  chargePointId: string;
  action: string;
  payload: unknown;
  timestamp: Date;
}

export interface BufferTransition {
  state: BufferedMessage[];
  dropped: BufferedMessage | null;
}

export interface BufferFlushResult {
  state: BufferedMessage[];
  messages: BufferedMessage[];
}

export interface BufferStats {
  size: number;
  oldestMs: number | null;
  byAction: Record<string, number>;
}

export const MAX_BUFFER_SIZE = 10_000;
export const MAX_BUFFER_RETRIES = 3;
export const PERSIST_SNAPSHOT_LIMIT = 1_000;

/** Append a new message, evicting the oldest message when the buffer is full. */
export function appendBufferedMessage(
  state: BufferedMessage[],
  input: BufferedMessageInput
): BufferTransition {
  const full = state.length >= MAX_BUFFER_SIZE;
  const kept = full ? state.slice(1) : state.slice();
  const message: BufferedMessage = {
    chargePointId: input.chargePointId,
    action: input.action,
    payload: input.payload,
    timestamp: input.timestamp,
    retries: 0,
  };
  return {
    state: [...kept, message],
    dropped: full ? state[0] ?? null : null,
  };
}

/** Remove and return every buffered message for one charge point, preserving order. */
export function flushBufferedMessages(
  state: BufferedMessage[],
  chargePointId: string
): BufferFlushResult {
  const messages = state.filter((message) => message.chargePointId === chargePointId);
  const remaining = state.filter((message) => message.chargePointId !== chargePointId);
  return { state: remaining, messages };
}

/**
 * Requeue a message after a failed replay. Enforces MAX_BUFFER_SIZE (evicting
 * oldest when full) and increments retries immutably without mutating input.
 */
export function rebufferBufferedMessage(
  state: BufferedMessage[],
  message: BufferedMessage
): BufferTransition {
  if (message.retries < MAX_BUFFER_RETRIES) {
    const full = state.length >= MAX_BUFFER_SIZE;
    const kept = full ? state.slice(1) : state.slice();
    return {
      state: [...kept, { ...message, retries: message.retries + 1 }],
      dropped: full ? state[0] ?? null : null,
    };
  }
  return { state: state.slice(), dropped: message };
}

/** Aggregate monitoring statistics at an explicit point in time. */
export function calculateBufferedMessageStats(
  state: BufferedMessage[],
  nowMs: number
): BufferStats {
  const byAction: Record<string, number> = {};
  let oldestMs: number | null = null;

  for (const message of state) {
    byAction[message.action] = (byAction[message.action] || 0) + 1;
    const age = nowMs - message.timestamp.getTime();
    if (oldestMs === null || age > oldestMs) oldestMs = age;
  }

  return { size: state.length, oldestMs, byAction };
}

/** Select the bounded snapshot that the persistence adapter may store. */
export function snapshotBufferedMessages(state: BufferedMessage[]): BufferedMessage[] {
  return state.slice(0, PERSIST_SNAPSHOT_LIMIT);
}
