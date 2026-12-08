/**
 * OCPP Offline Buffer — lưu messages khi charge point mất kết nối.
 *
 * Khi charge point reconnect, replay các messages bị miss.
 * Quan trọng cho: BootNotification, StatusNotification,
 * StartTransaction (transaction vẫn chạy dù CSMS down).
 *
 * Production: dùng Redis/BullMQ. Hiện tại: in-memory + DB fallback.
 * Module này là adapter giữ process state/logging/DB; các quy tắc buffer
 * thuần logic nằm trong `offline-buffer-core.ts`.
 */

import { prisma } from "../lib/prisma";
import { logger } from "../lib/logger";
import {
  appendBufferedMessage,
  calculateBufferedMessageStats,
  flushBufferedMessages,
  rebufferBufferedMessage,
  snapshotBufferedMessages,
  type BufferedMessage,
} from "./offline-buffer-core";

export type { BufferedMessage } from "./offline-buffer-core";

// In-memory buffer (fast path)
const buffer: BufferedMessage[] = [];

function replaceBufferState(next: BufferedMessage[]): void {
  buffer.splice(0, buffer.length, ...next);
}

/**
 * Buffer message khi charge point gửi nhưng CSMS chưa xử lý được.
 * Nếu buffer đầy, flush eldest.
 */
export function bufferMessage(chargePointId: string, action: string, payload: unknown): void {
  const result = appendBufferedMessage(buffer, {
    chargePointId,
    action,
    payload,
    timestamp: new Date(),
  });
  if (result.dropped) {
    logger.warn({ dropped: result.dropped.action }, "OCPP buffer full, dropped oldest message");
  }
  replaceBufferState(result.state);
}

/**
 * Flush buffer: trả về các messages cần replay khi charge point reconnect.
 * Marks as "being processed" by moving to processing queue.
 */
export function flushBuffer(chargePointId: string): BufferedMessage[] {
  const result = flushBufferedMessages(buffer, chargePointId);
  replaceBufferState(result.state);
  return result.messages;
}

/**
 * Return messages to buffer if replay failed (retry).
 */
export function rebufferMessage(msg: BufferedMessage): void {
  const result = rebufferBufferedMessage(buffer, msg);
  replaceBufferState(result.state);
  if (result.dropped) {
    logger.error(
      { action: result.dropped.action, cp: result.dropped.chargePointId, retries: result.dropped.retries },
      "OCPP buffer: message exceeded max retries, dropped"
    );
  }
}

/** Get buffer stats for monitoring */
export function getBufferStats(): { size: number; oldestMs: number | null; byAction: Record<string, number> } {
  return calculateBufferedMessageStats(buffer, Date.now());
}

/**
 * Persist buffer to DB for crash recovery.
 * Called periodically or before shutdown.
 */
export async function persistBuffer(): Promise<number> {
  if (buffer.length === 0) return 0;
  try {
    // Store as JSON in AuditLog (lightweight, no new schema needed)
    await prisma.auditLog.create({
      data: {
        actorId: "SYSTEM",
        role: "SYSTEM",
        action: "OCPP_BUFFER_PERSIST",
        entity: "Buffer",
        entityId: `buffer-${Date.now()}`,
        detail: JSON.stringify(snapshotBufferedMessages(buffer)),
        ip: "localhost",
      },
    });
    return buffer.length;
  } catch (e: unknown) {
    logger.error({ err: e instanceof Error ? e.message : String(e) }, "Failed to persist OCPP buffer");
    return 0;
  }
}
