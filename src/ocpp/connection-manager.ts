/**
 * OCPP Connection Manager — track connections, rate limit per charge point.
 *
 * Production cần:
 * - Biết charge point nào đang online
 * - Rate limit防止 abuse (quá nhiều heartbeat/message)
 * - Health check data cho monitoring
 * - Graceful disconnect detection
 */

import { WebSocket } from "ws";
import { ChargePointState, createChargePointState } from "./state-machine";

export interface ConnectionEntry {
  chargePointId: string;
  ws: WebSocket;
  state: ChargePointState;
  connectedAt: Date;
  messageCount: number;
  lastMessageAt: Date;
}

// Rate limit config per charge point
const RATE_LIMIT = {
  maxMessagesPerMinute: 60, // OCPP spec: ~1 msg/s bursts allowed
  windowMs: 60_000,
};

export class ConnectionManager {
  private connections = new Map<string, ConnectionEntry>();
  private rateLimitCounters = new Map<string, { count: number; resetAt: number }>();

  /** Register charge point connection */
  connect(chargePointId: string, ws: WebSocket, connectorCount: number): ConnectionEntry {
    // Close existing connection if any (charge point reconnect)
    const existing = this.connections.get(chargePointId);
    if (existing && existing.ws.readyState === WebSocket.OPEN) {
      existing.ws.close(1000, "Replaced by new connection");
    }

    const state = createChargePointState(chargePointId, connectorCount);
    const entry: ConnectionEntry = {
      chargePointId,
      ws,
      state,
      connectedAt: new Date(),
      messageCount: 0,
      lastMessageAt: new Date(),
    };
    this.connections.set(chargePointId, entry);
    return entry;
  }

  /** Mark charge point as disconnected */
  disconnect(chargePointId: string): void {
    const entry = this.connections.get(chargePointId);
    if (entry) {
      entry.state.status = "Offline";
      // Don't delete — keep state for reconnect sync
    }
  }

  /** Get connection entry */
  get(chargePointId: string): ConnectionEntry | undefined {
    return this.connections.get(chargePointId);
  }

  /** Check rate limit — returns true if allowed, false if throttled */
  checkRateLimit(chargePointId: string): boolean {
    const now = Date.now();
    let counter = this.rateLimitCounters.get(chargePointId);

    if (!counter || now > counter.resetAt) {
      counter = { count: 0, resetAt: now + RATE_LIMIT.windowMs };
      this.rateLimitCounters.set(chargePointId, counter);
    }

    counter.count++;
    return counter.count <= RATE_LIMIT.maxMessagesPerMinute;
  }

  /** Record message for rate tracking */
  recordMessage(chargePointId: string): void {
    const entry = this.connections.get(chargePointId);
    if (entry) {
      entry.messageCount++;
      entry.lastMessageAt = new Date();
    }
  }

  /** Get all online connections */
  getOnline(): ConnectionEntry[] {
    return Array.from(this.connections.values()).filter(
      (e) => e.ws.readyState === WebSocket.OPEN && e.state.status !== "Offline"
    );
  }

  /** Get all offline connections (disconnected but had state) */
  getOffline(): ChargePointState[] {
    return Array.from(this.connections.values())
      .filter((e) => e.state.status === "Offline")
      .map((e) => e.state);
  }

  /** Health check data for monitoring endpoint */
  getHealthReport(): {
    total: number;
    online: number;
    offline: number;
    faulted: number;
    stale: number;
  } {
    let online = 0, offline = 0, faulted = 0, stale = 0;
    for (const entry of Array.from(this.connections.values())) {
      if (entry.ws.readyState !== WebSocket.OPEN || entry.state.status === "Offline") {
        offline++;
      } else if (entry.state.status === "Faulted") {
        faulted++;
      } else {
        online++;
        // Check stale
        if (Date.now() - entry.state.lastHeartbeat.getTime() > 5 * 60 * 1000) {
          stale++;
        }
      }
    }
    return { total: this.connections.size, online, offline, faulted, stale };
  }

  /** Cleanup stale connections */
  cleanup(maxStaleMs = 10 * 60 * 1000): string[] {
    const cleaned: string[] = [];
    for (const [id, entry] of Array.from(this.connections.entries())) {
      if (entry.ws.readyState !== WebSocket.OPEN) {
        this.connections.delete(id);
        cleaned.push(id);
        continue;
      }
      if (Date.now() - entry.state.lastHeartbeat.getTime() > maxStaleMs) {
        entry.ws.close(1001, "Heartbeat timeout");
        this.connections.delete(id);
        cleaned.push(id);
      }
    }
    return cleaned;
  }

  /** Number of active connections */
  get size(): number {
    return this.connections.size;
  }
}
