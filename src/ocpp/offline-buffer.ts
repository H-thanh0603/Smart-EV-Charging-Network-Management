/**
 * OCPP Offline Buffer — lưu messages khi charge point mất kết nối.
 *
 * Khi charge point reconnect, replay các messages bị miss.
 * Quan trọng cho: BootNotification, StatusNotification,
 * StartTransaction (transaction vẫn chạy dù CSMS down).
 *
 * Production: dùng Redis/BullMQ. Hiện tại: in-memory + DB fallback.
 */

import { prisma } from "../lib/prisma";
import { logger } from "../lib/logger";

export interface BufferedMessage {
  chargePointId: string;
  action: string;
  payload: any;
  timestamp: Date;
  retries: number;
}

const MAX_BUFFER_SIZE = 10_000;
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 5_000;

// In-memory buffer (fast path)
const buffer: BufferedMessage[] = [];

/**
 * Buffer message khi charge point gửi nhưng CSMS chưa xử lý được.
 * Nếu buffer đầy, flush eldest.
 */
export function bufferMessage(chargePointId: string, action: string, payload: any): void {
  if (buffer.length >= MAX_BUFFER_SIZE) {
    const dropped = buffer.shift();
    logger.warn({ dropped: dropped?.action }, "OCPP buffer full, dropped oldest message");
  }
  buffer.push({
    chargePointId,
    action,
    payload,
    timestamp: new Date(),
    retries: 0,
  });
}

/**
 * Flush buffer: trả về các messages cần replay khi charge point reconnect.
 * Marks as "being processed" by moving to processing queue.
 */
export function flushBuffer(chargePointId: string): BufferedMessage[] {
  const messages = buffer.filter((m) => m.chargePointId === chargePointId);
  // Remove from buffer
  for (const msg of messages) {
    const idx = buffer.indexOf(msg);
    if (idx !== -1) buffer.splice(idx, 1);
  }
  return messages;
}

/**
 * Return messages to buffer if replay failed (retry).
 */
export function rebufferMessage(msg: BufferedMessage): void {
  if (msg.retries < MAX_RETRIES) {
    msg.retries++;
    buffer.push(msg);
  } else {
    logger.error(
      { action: msg.action, cp: msg.chargePointId, retries: msg.retries },
      "OCPP buffer: message exceeded max retries, dropped"
    );
  }
}

/** Get buffer stats for monitoring */
export function getBufferStats(): { size: number; oldestMs: number | null; byAction: Record<string, number> } {
  const byAction: Record<string, number> = {};
  let oldestMs: number | null = null;

  for (const msg of buffer) {
    byAction[msg.action] = (byAction[msg.action] || 0) + 1;
    const age = Date.now() - msg.timestamp.getTime();
    if (oldestMs === null || age > oldestMs) oldestMs = age;
  }

  return { size: buffer.length, oldestMs, byAction };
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
        detail: JSON.stringify(buffer.slice(0, 1000)), // cap at 1000 entries
        ip: "localhost",
      },
    });
    return buffer.length;
  } catch (e: any) {
    logger.error({ err: e.message }, "Failed to persist OCPP buffer");
    return 0;
  }
}
