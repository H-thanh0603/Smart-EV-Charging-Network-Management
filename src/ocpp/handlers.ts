// >>> rust-anything: ocpp-core-rs is on. `rust-anything disable ../../rust/ocpp-core-rs` removes this block.
const __rustAnything_ocpp_core_rs = ((p) => p && p.env.RUST_ANYTHING_MODE !== 'old' && p.env.RUST_ANYTHING_UNIT_OCPP_CORE !== 'original' && (() => { try { const m = p.getBuiltinModule('node:module'); const at = p.getBuiltinModule('node:path').join(import.meta.dirname, "../../rust/ocpp-core-rs/index.cjs"); return m.createRequire(at)(at) } catch (e) { if (p.env.RUST_ANYTHING_MODE === 'new') throw e } })())(globalThis.process)
// @ts-expect-error -- rust-anything native interop assignment
if (__rustAnything_ocpp_core_rs) { parseTelemetry = __rustAnything_ocpp_core_rs.parseTelemetry; parseMeterWh = __rustAnything_ocpp_core_rs.parseMeterWh }
// <<< rust-anything: ocpp-core-rs
/**
 * OCPP 1.6 J Message Handlers — extracted + enhanced.
 *
 * Xử lý tất cả OCPP actions theo spec:
 * - Core: BootNotification, Heartbeat, StatusNotification, Authorize
 * - Transaction: StartTransaction, StopTransaction, MeterValues
 * - Remote: Reset, UnlockConnector, ChangeAvailability, ClearCache
 * - Diagnostics: GetDiagnostics, DiagnosticsStatusNotification,
 *   FirmwareStatusNotification, LogStatusNotification
 * - DataTransfer: generic extension
 */

import { WebSocket } from "ws";
import { prisma } from "../lib/prisma";
import { finalizeSession } from "../lib/session";
import { prepareSessionBilling, placeHold, BillingError } from "../lib/billing";
import { ConnectionEntry } from "./connection-manager";
import { mapOcppStatus, validateTransition } from "./state-machine";
import { logger } from "../lib/logger";

export type OcppPayload = Record<string, unknown> | null | undefined;
type SendFn = (ws: WebSocket, uniqueId: string, payload: Record<string, unknown>) => void;
type SendErrorFn = (ws: WebSocket, uniqueId: string, code: string, desc: string) => void;
type LogFn = (cpId: string, ...args: unknown[]) => void;

function errMsg(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

function optStr(v: unknown): string | undefined {
  return typeof v === "string" ? v : undefined;
}

// transactionId (int) -> info (persisted to DB in StartTransaction)
const transactions = new Map<number, { sessionId: string; slotId: string; meterStart: number; connectorId: number }>();
// MeterValues cuối cùng theo txn — StopTransaction thiếu meterStop dùng fallback này thay vì chốt 0 kWh
const lastMeterWh = new Map<number, number>();
let txCounter = Math.floor(Date.now() / 1000);

async function findUserByIdTag(idTag: string) {
  if (!idTag) return null;
  return prisma.user.findFirst({
    where: { OR: [{ id: idTag }, { email: idTag }] },
    select: { id: true, email: true },
  });
}

/**
 * Main handler — dispatch OCPP action to specific handler.
 */
export async function handleOcppCall(
  ws: WebSocket,
  entry: ConnectionEntry,
  action: string,
  payload: OcppPayload,
  uniqueId: string,
  sendResult: SendFn,
  sendError: SendErrorFn,
  log: LogFn
): Promise<void> {
  const cpId = entry.chargePointId;

  // Rate limit check

  switch (action) {
    // ── Core ──
    case "BootNotification":
      await handleBootNotification(ws, entry, payload, uniqueId, sendResult, log);
      break;
    case "Heartbeat":
      await handleHeartbeat(entry, uniqueId, sendResult);
      break;
    case "StatusNotification":
      await handleStatusNotification(entry, payload, uniqueId, sendResult, log);
      break;
    case "Authorize":
      await handleAuthorize(ws, payload, uniqueId, sendResult);
      break;

    // ── Transaction ──
    case "StartTransaction":
      await handleStartTransaction(ws, entry, payload, uniqueId, sendResult, sendError, log);
      break;
    case "StopTransaction":
      await handleStopTransaction(entry, payload, uniqueId, sendResult, sendError, log);
      break;
    case "MeterValues":
      await handleMeterValues(entry, payload, uniqueId, sendResult, log);
      break;

    // ── Remote Control ──
    case "Reset":
      await handleReset(entry, payload, uniqueId, sendResult, log);
      break;
    case "UnlockConnector":
      await handleUnlockConnector(entry, payload, uniqueId, sendResult, log);
      break;
    case "ChangeAvailability":
      await handleChangeAvailability(entry, payload, uniqueId, sendResult, log);
      break;
    case "ClearCache":
      await handleClearCache(entry, uniqueId, sendResult);
      break;

    // ── Diagnostics ──
    case "GetDiagnostics":
      await handleGetDiagnostics(entry, uniqueId, sendResult);
      break;
    case "DiagnosticsStatusNotification":
      await handleDiagnosticsStatusNotification(entry, payload, uniqueId, sendResult, log);
      break;
    case "FirmwareStatusNotification":
      await handleFirmwareStatusNotification(entry, payload, uniqueId, sendResult, log);
      break;
    case "LogStatusNotification":
      sendResult(ws, uniqueId, {}); // Acknowledge
      break;

    // ── DataTransfer ──
    case "DataTransfer":
      sendResult(ws, uniqueId, { status: "Accepted" });
      break;

    default:
      log(cpId, `Unknown action: ${action}`);
      sendError(ws, uniqueId, "NotImplemented", `Action ${action} not supported`);
  }
}

// ═══════════════════════════════════════════════
// Core handlers
// ═══════════════════════════════════════════════

async function handleBootNotification(
  ws: WebSocket,
  entry: ConnectionEntry,
  payload: OcppPayload,
  uniqueId: string,
  sendResult: SendFn,
  log: LogFn
) {
  const cpId = entry.chargePointId;
  log(cpId, "BootNotification", optStr(payload?.chargePointModel) || "");

  entry.state.bootTime = new Date();
  entry.state.firmwareVersion = optStr(payload?.firmwareVersion);
  entry.state.vendor = optStr(payload?.chargePointVendor);
  entry.state.model = optStr(payload?.chargePointModel);
  entry.state.status = "Online";

  // Load slot IDs from DB
  const slots = await prisma.slot.findMany({
    where: { stationId: cpId },
    select: { id: true },
  });

  if (slots.length > 0) {
    await prisma.slot.updateMany({
      where: { id: { in: slots.map((s) => s.id) } },
      data: { lastHeartbeat: new Date(), lastError: null },
    });
  }

  sendResult(ws, uniqueId, {
    status: "Accepted",
    currentTime: new Date().toISOString(),
    interval: 30,
  });
}

async function handleHeartbeat(
  entry: ConnectionEntry,
  uniqueId: string,
  sendResult: SendFn
) {
  entry.state.lastHeartbeat = new Date();

  const slots = await prisma.slot.findMany({
    where: { stationId: entry.chargePointId },
    select: { id: true },
  });

  if (slots.length > 0) {
    await prisma.slot.updateMany({
      where: { id: { in: slots.map((s) => s.id) } },
      data: { lastHeartbeat: new Date() },
    });
  }

  sendResult(entry.ws, uniqueId, { currentTime: new Date().toISOString() });
}

async function handleStatusNotification(
  entry: ConnectionEntry,
  payload: OcppPayload,
  uniqueId: string,
  sendResult: SendFn,
  log: LogFn
) {
  const cpId = entry.chargePointId;
  const connectorId = Number(payload?.connectorId || 0);
  const ocppStatus = optStr(payload?.status) || "Available";
  const mapped = mapOcppStatus(ocppStatus);
  const errorCode = optStr(payload?.errorCode) || "NoError";

  log(cpId, `StatusNotification connector=${connectorId} -> ${ocppStatus} (${mapped})`);

  // Validate transition
  const conn = entry.state.connectors.get(connectorId);
  if (conn) {
    const validNext = validateTransition(conn.status, mapped);
    if (validNext) {
      conn.status = validNext;
      conn.errorCode = errorCode;
      conn.lastStatusChange = new Date();
    } else {
      log(cpId, `Invalid transition: ${conn.status} -> ${mapped}, forcing to ${mapped}`);
      conn.status = mapped;
      conn.errorCode = errorCode;
      conn.lastStatusChange = new Date();
    }
  }

  // Update DB
  const slots = await prisma.slot.findMany({
    where: { stationId: cpId },
    orderBy: { slotNumber: "asc" },
    select: { id: true },
  });

  const slotId = slots[connectorId - 1]?.id;
  if (slotId) {
    const slotStatus = mapped === "Charging" || mapped === "SuspendedEV" || mapped === "SuspendedEVSE"
      ? "CHARGING"
      : mapped === "Available" || mapped === "Finishing"
        ? "AVAILABLE"
        : mapped === "Reserved"
          ? "OCCUPIED"
          : "MAINTENANCE";

    await prisma.slot.update({
      where: { id: slotId },
      data: {
        status: slotStatus,
        lastError: errorCode !== "NoError" ? errorCode : null,
        lastCheckAt: new Date(),
        lastHeartbeat: new Date(),
      },
    });
  }

  sendResult(entry.ws, uniqueId, {});
}

async function handleAuthorize(
  ws: WebSocket,
  payload: OcppPayload,
  uniqueId: string,
  sendResult: SendFn
) {
  const idTag = String(payload?.idTag || "");
  const user = await findUserByIdTag(idTag);
  // Trả đúng socket gọi — trước đây gửi vào socket giả, trụ sạc treo chờ Authorize
  sendResult(ws, uniqueId, { idTagInfo: { status: user ? "Accepted" : "Invalid" } });
}

// ═══════════════════════════════════════════════
// Transaction handlers
// ═══════════════════════════════════════════════

async function handleStartTransaction(
  ws: WebSocket,
  entry: ConnectionEntry,
  payload: OcppPayload,
  uniqueId: string,
  sendResult: SendFn,
  sendError: SendErrorFn,
  log: LogFn
) {
  const cpId = entry.chargePointId;
  const connectorId = Number(payload?.connectorId || 0);
  const idTag = String(payload?.idTag || "");
  const meterStart = Number(payload?.meterStart || 0);

  const slots = await prisma.slot.findMany({
    where: { stationId: cpId },
    orderBy: { slotNumber: "asc" },
    select: { id: true },
  });

  const slotId = slots[connectorId - 1]?.id;
  const user = await findUserByIdTag(idTag);

  if (!slotId || !user) {
    sendResult(ws, uniqueId, { transactionId: 0, idTagInfo: { status: "Invalid" } });
    return;
  }

  const transactionId = ++txCounter;

  // Idempotent + atomic trong cùng transaction: partial unique index
  // charging_session_one_active_per_slot chặn tuyệt đối 2 phiên ACTIVE/slot.
  let session: { id: string; dedupTxnId?: number };
  try {
    session = await prisma.$transaction(async (tx) => {
      const inflight = await tx.chargingSession.findFirst({
        where: { slotId, status: "ACTIVE" },
        select: { id: true, transactionId: true },
      });
      if (inflight?.transactionId) {
        const existingTxn = Number(inflight.transactionId);
        if (existingTxn) return { id: inflight.id, dedupTxnId: existingTxn };
      }
      if (inflight) throw new BillingError("SLOT_BUSY");

      const stationId = cpId;
      const billing = await prepareSessionBilling(tx, user.id, stationId);
      const created = await tx.chargingSession.create({
        data: {
          userId: user.id,
          slotId,
          status: "ACTIVE",
          startTime: new Date(),
          transactionId: String(transactionId),
          meterStart,
          pricingMultiplier: billing.multiplier,
        },
      });
      await placeHold(tx, user.id, created.id, billing.holdAmount);
      await tx.slot.update({ where: { id: slotId }, data: { status: "CHARGING" } });
      return { id: created.id };
    });
  } catch (e: unknown) {
    if (e instanceof BillingError) {
      log(cpId, `StartTransaction blocked user=${user.email} reason=${e.message}`);
      sendResult(ws, uniqueId, { transactionId: 0, idTagInfo: { status: "Blocked" } });
      return;
    }
    const code = typeof e === "object" && e !== null && "code" in e ? (e as { code?: unknown }).code : undefined;
    if (code === "P2002" || code === "23505") {
      log(cpId, `StartTransaction slot conflict connector=${connectorId}`);
      sendResult(ws, uniqueId, { transactionId: 0, idTagInfo: { status: "Blocked" } });
      return;
    }
    throw e;
  }

  if (session.dedupTxnId) {
    transactions.set(session.dedupTxnId, { sessionId: session.id, slotId, meterStart, connectorId });
    log(cpId, `StartTransaction dedup connector=${connectorId} txn=${session.dedupTxnId}`);
    sendResult(ws, uniqueId, { transactionId: session.dedupTxnId, idTagInfo: { status: "Accepted" } });
    return;
  }

  // Track in memory
  transactions.set(transactionId, { sessionId: session.id, slotId, meterStart, connectorId });

  // Update state machine
  const conn = entry.state.connectors.get(connectorId);
  if (conn) {
    conn.status = "Charging";
    conn.transactionId = transactionId;
    conn.meterStart = meterStart;
    conn.lastStatusChange = new Date();
  }

  log(cpId, `StartTransaction connector=${connectorId} user=${user.email} txn=${transactionId}`);
  sendResult(ws, uniqueId, { transactionId, idTagInfo: { status: "Accepted" } });
}

async function handleStopTransaction(
  entry: ConnectionEntry,
  payload: OcppPayload,
  uniqueId: string,
  sendResult: SendFn,
  sendError: SendErrorFn,
  log: LogFn
) {
  const cpId = entry.chargePointId;
  const transactionId = Number(payload?.transactionId || 0);
  const info = transactions.get(transactionId);

  if (!info) {
    // Try to find in DB (reconnect scenario)
    const session = await prisma.chargingSession.findFirst({
      where: { transactionId: String(transactionId), status: "ACTIVE" },
    });
    if (session) {
      const rawStop = Number(payload?.meterStop);
      // OCPP 1.6 quy định meterStart/meterStop là Wh. Không được đoán đơn vị theo độ lớn.
      const meterStopWh = Number.isFinite(rawStop) && rawStop > 0 ? rawStop : lastMeterWh.get(transactionId) ?? 0;
      const stopKwh = meterStopWh / 1000;
      const startKwh = (session.meterStart || 0) / 1000;
      const energyKwh = Math.max(stopKwh - startKwh, 0);
      try {
        await finalizeSession(session.id, { energyKwhOverride: energyKwh });
        log(cpId, `StopTransaction (recovered) txn=${transactionId} energy=${energyKwh.toFixed(3)}kWh`);
      } catch (e: unknown) {
        log(cpId, `StopTransaction error: ${errMsg(e)}`);
      }
      sendResult(entry.ws, uniqueId, { idTagInfo: { status: "Accepted" } });
      return;
    }
    sendResult(entry.ws, uniqueId, { idTagInfo: { status: "Invalid" } });
    return;
  }

  const rawStop = Number(payload?.meterStop);
  const meterStopWh = Number.isFinite(rawStop) && rawStop > 0 ? rawStop : lastMeterWh.get(transactionId) ?? info.meterStart;
  const stopKwh = meterStopWh / 1000;
  const startKwh = info.meterStart / 1000;
  const energyKwh = Math.max(stopKwh - startKwh, 0);

  try {
    const result = await finalizeSession(info.sessionId, { energyKwhOverride: energyKwh });
    log(cpId, `StopTransaction txn=${transactionId} energy=${energyKwh.toFixed(3)}kWh amount=${result.amount}₫`);
  } catch (e: unknown) {
    log(cpId, `StopTransaction error: ${errMsg(e)}`);
  }

  // Update state machine
  entry.state.status = "Online";
  const conn = entry.state.connectors.get(info.connectorId);
  if (conn) {
    conn.status = "Finishing";
    conn.transactionId = undefined;
    conn.meterStart = undefined;
    conn.lastStatusChange = new Date();
  }

  transactions.delete(transactionId);
  lastMeterWh.delete(transactionId);
  sendResult(entry.ws, uniqueId, { idTagInfo: { status: "Accepted" } });
}

export type TelemetrySample = {
  energyWh: number | null;
  powerKw: number | null;
  socPercent: number | null;
  voltageV: number | null;
  currentA: number | null;
};

/** Parse OCPP MeterValues → chỉ số mới nhất theo measurand, chuẩn hoá đơn vị rõ ràng. */
export function parseTelemetry(payload: unknown): TelemetrySample {
  const out: TelemetrySample = { energyWh: null, powerKw: null, socPercent: null, voltageV: null, currentA: null };
  const values = (payload as { meterValue?: unknown } | null | undefined)?.meterValue;
  if (!Array.isArray(values)) return out;
  for (const mv of values) {
    const samples = (mv as { sampledValue?: unknown } | null | undefined)?.sampledValue;
    if (!Array.isArray(samples)) continue;
    for (const s of samples) {
      const sample = s as { value?: unknown; measurand?: unknown; unit?: unknown } | null | undefined;
      const v = Number(sample?.value);
      if (!Number.isFinite(v)) continue;
      const measurand = (typeof sample?.measurand === "string" && sample.measurand) || "Energy.Active.Import.Register";
      const unit = typeof sample?.unit === "string" ? sample.unit : undefined;
      if (measurand === "Energy.Active.Import.Register") {
        const u = unit || "Wh";
        const wh = u === "kWh" ? v * 1000 : u === "Wh" ? v : NaN;
        if (Number.isFinite(wh)) out.energyWh = wh;
      } else if (measurand === "Power.Active.Import") {
        const u = unit || "W";
        const kw = u === "kW" ? v : u === "W" ? v / 1000 : NaN;
        if (Number.isFinite(kw)) out.powerKw = kw;
      } else if (measurand === "SoC") {
        out.socPercent = v;
      } else if (measurand === "Voltage") {
        out.voltageV = v;
      } else if (measurand === "Current.Import") {
        out.currentA = v;
      }
    }
  }
  return out;
}

/** Parse OCPP MeterValues → Wh mới nhất. Trả null nếu payload không có số đọc được. */
export function parseMeterWh(payload: unknown): number | null {
  return parseTelemetry(payload).energyWh;
}

// Giới nhịp ghi telemetry: tối đa 1 lần/20s mỗi txn để tránh write amplification.
const lastTelemetryWrite = new Map<number, number>();

async function handleMeterValues(
  entry: ConnectionEntry,
  payload: OcppPayload,
  uniqueId: string,
  sendResult: SendFn,
  log: LogFn
) {
  const transactionId = Number(payload?.transactionId || 0);
  const tele = parseTelemetry(payload);
  if (tele.energyWh != null && transactionId) {
    lastMeterWh.set(transactionId, tele.energyWh);
    log(entry.chargePointId, `MeterValues txn=${transactionId} value=${tele.energyWh}Wh`);
  }

  // Persist time-series + cache chỉ số mới nhất lên session (UI realtime đọc từ đây)
  const hasData = tele.energyWh != null || tele.powerKw != null || tele.socPercent != null;
  if (transactionId && hasData) {
    const lastWrite = lastTelemetryWrite.get(transactionId) || 0;
    if (Date.now() - lastWrite >= 20_000) {
      lastTelemetryWrite.set(transactionId, Date.now());
      const info = transactions.get(transactionId);
      const sessionId = info?.sessionId;
      if (sessionId) {
        try {
          await prisma.$transaction([
            prisma.meterReading.create({
              data: {
                sessionId,
                transactionId: String(transactionId),
                energyWh: tele.energyWh,
                powerKw: tele.powerKw,
                socPercent: tele.socPercent,
                voltageV: tele.voltageV,
                currentA: tele.currentA,
              },
            }),
            prisma.chargingSession.update({
              where: { id: sessionId },
              data: {
                livePowerKw: tele.powerKw ?? undefined,
                liveSocPercent: tele.socPercent ?? undefined,
                liveEnergyKwh: tele.energyWh != null && info ? Math.max(tele.energyWh / 1000 - info.meterStart / 1000, 0) : undefined,
                lastTelemetryAt: new Date(),
              },
            }),
          ]);
        } catch (e: unknown) {
          log(entry.chargePointId, `telemetry persist error: ${errMsg(e)}`);
        }
      }
    }
  }
  sendResult(entry.ws, uniqueId, {});
}

// ═══════════════════════════════════════════════
// Remote Control handlers
// ═══════════════════════════════════════════════

async function handleReset(
  entry: ConnectionEntry,
  payload: OcppPayload,
  uniqueId: string,
  sendResult: SendFn,
  log: LogFn
) {
  const cpId = entry.chargePointId;
  const type = payload?.type || "Immediate"; // Immediate or OnIdle
  log(cpId, `Reset requested: type=${type}`);

  // Notify charge point to reset — it should reboot and reconnect
  sendResult(entry.ws, uniqueId, { status: "Accepted" });

  // If immediate, close connection after a short delay
  if (type === "Immediate") {
    setTimeout(() => {
      if (entry.ws.readyState === WebSocket.OPEN) {
        entry.ws.close(1000, "Reset requested by CSMS");
      }
    }, 1000);
  }
}

async function handleUnlockConnector(
  entry: ConnectionEntry,
  payload: OcppPayload,
  uniqueId: string,
  sendResult: SendFn,
  log: LogFn
) {
  const cpId = entry.chargePointId;
  const connectorId = Number(payload?.connectorId || 1);
  log(cpId, `UnlockConnector requested: connector=${connectorId}`);

  // Update state: if was charging, force to Available
  const conn = entry.state.connectors.get(connectorId);
  if (conn && (conn.status === "Charging" || conn.status === "SuspendedEV" || conn.status === "SuspendedEVSE")) {
    // Cancel the transaction if active
    if (conn.transactionId) {
      const info = transactions.get(conn.transactionId);
      if (info) {
        try {
          const lastWh = lastMeterWh.get(conn.transactionId);
          const stopKwh = lastWh != null ? lastWh / 1000 : undefined;
          const startKwh = info.meterStart / 1000;
          const energyKwh = stopKwh != null ? Math.max(stopKwh - startKwh, 0) : undefined;
          await finalizeSession(info.sessionId, energyKwh != null ? { energyKwhOverride: energyKwh } : undefined);
          log(cpId, `Force finalized session ${info.sessionId}`);
        } catch { /* already finalized */ }
        transactions.delete(conn.transactionId);
        lastMeterWh.delete(conn.transactionId);
      }
      conn.transactionId = undefined;
    }
    conn.status = "Available";
    conn.lastStatusChange = new Date();
  }

  sendResult(entry.ws, uniqueId, { status: "Accepted" });
}

async function handleChangeAvailability(
  entry: ConnectionEntry,
  payload: OcppPayload,
  uniqueId: string,
  sendResult: SendFn,
  log: LogFn
) {
  const cpId = entry.chargePointId;
  const type = payload?.type || "Operative"; // Operative or Inoperative
  const connectorId = Number(payload?.connectorId || 0);
  log(cpId, `ChangeAvailability type=${type} connector=${connectorId}`);

  if (connectorId === 0) {
    // Affects all connectors
    for (const [, conn] of Array.from(entry.state.connectors.entries())) {
      conn.status = type === "Operative" ? "Available" : "Unavailable";
      conn.lastStatusChange = new Date();
    }
  } else {
    const conn = entry.state.connectors.get(connectorId);
    if (conn) {
      conn.status = type === "Operative" ? "Available" : "Unavailable";
      conn.lastStatusChange = new Date();
    }
  }

  sendResult(entry.ws, uniqueId, { status: "Accepted" });
}

async function handleClearCache(
  entry: ConnectionEntry,
  uniqueId: string,
  sendResult: SendFn
) {
  sendResult(entry.ws, uniqueId, { status: "Accepted" });
}

// ═══════════════════════════════════════════════
// Diagnostics handlers
// ═══════════════════════════════════════════════

async function handleGetDiagnostics(
  entry: ConnectionEntry,
  uniqueId: string,
  sendResult: SendFn
) {
  // Return diagnostic info
  const slots = await prisma.slot.findMany({
    where: { stationId: entry.chargePointId },
    select: { id: true, status: true, lastError: true, lastHeartbeat: true },
  });

  sendResult(entry.ws, uniqueId, {
    status: "Accepted",
    file: `diagnostics-${entry.chargePointId}-${Date.now()}.log`,
  });
}

async function handleDiagnosticsStatusNotification(
  entry: ConnectionEntry,
  payload: OcppPayload,
  uniqueId: string,
  sendResult: SendFn,
  log: LogFn
) {
  log(entry.chargePointId, `DiagnosticsStatus: ${optStr(payload?.status) ?? ""}`);
  sendResult(entry.ws, uniqueId, {});
}

async function handleFirmwareStatusNotification(
  entry: ConnectionEntry,
  payload: OcppPayload,
  uniqueId: string,
  sendResult: SendFn,
  log: LogFn
) {
  const cpId = entry.chargePointId;
  const status = optStr(payload?.status);
  log(cpId, `FirmwareStatus: ${status ?? ""}`);

  if (status === "Installed") {
    entry.state.firmwareVersion = optStr(payload?.firmwareVersion) || entry.state.firmwareVersion;
  }

  sendResult(entry.ws, uniqueId, {});
}

// ═══════════════════════════════════════════════
// State recovery (for reconnect)
// ═══════════════════════════════════════════════

/**
 * Recover active transactions from DB on server restart.
 * Called once at startup.
 */
export async function recoverTransactions(): Promise<number> {
  const activeSessions = await prisma.chargingSession.findMany({
    where: { status: "ACTIVE", transactionId: { not: null } },
    select: { id: true, slotId: true, transactionId: true, meterStart: true, slot: { select: { stationId: true } } },
  });

  let recovered = 0;
  for (const session of activeSessions) {
    const txId = Number(session.transactionId);
    if (txId && !transactions.has(txId)) {
      transactions.set(txId, {
        sessionId: session.id,
        slotId: session.slotId,
        meterStart: session.meterStart || 0,
        connectorId: 1, // Will be corrected when charge point reconnects
      });
      recovered++;
    }
  }

  if (recovered > 0) {
    logger.info({ count: recovered }, "Recovered active OCPP transactions from DB");
  }
  return recovered;
}

/** Get active transaction count */
export function getActiveTransactionCount(): number {
  return transactions.size;
}
