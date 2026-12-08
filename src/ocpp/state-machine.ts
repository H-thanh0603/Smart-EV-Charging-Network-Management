// >>> rust-anything: ocpp-state-rs is on. `rust-anything disable ../../rust/ocpp-state-rs` removes this block.
// eslint-disable-next-line @typescript-eslint/ban-ts-comment -- generated rust-anything bridge
// @ts-ignore
const __rustAnything_ocpp_state_rs = ((p) => p && p.env.RUST_ANYTHING_MODE !== 'old' && p.env.RUST_ANYTHING_UNIT_OCPP_STATE !== 'original' && (() => { try { const m = p.getBuiltinModule('node:module'); const at = p.getBuiltinModule('node:path').join(import.meta.dirname, "../../rust/ocpp-state-rs/index.cjs"); return m.createRequire(at)(at) } catch (e) { if (p.env.RUST_ANYTHING_MODE === 'new') throw e } })())(globalThis.process)
// @ts-expect-error -- rust-anything native interop assignment
if (__rustAnything_ocpp_state_rs) { mapOcppStatus = __rustAnything_ocpp_state_rs.mapOcppStatus; validateTransition = __rustAnything_ocpp_state_rs.validateTransition; createChargePointState = __rustAnything_ocpp_state_rs.createChargePointState; isChargePointStale = __rustAnything_ocpp_state_rs.isChargePointStale; getConnectorSessionDuration = __rustAnything_ocpp_state_rs.getConnectorSessionDuration }
// <<< rust-anything: ocpp-state-rs
/**
 * Charge Point State Machine — OCPP 1.6 J
 *
 * Track trạng thái từng connector theo OCPP spec:
 *   Available → Preparing → Charging → Finishing → Available
 *   Available → Faulted → Unavailable → Available
 *
 * State machine giúp CSMS biết charge point đang ở đâu,
 * sync lại sau reconnect, và detect stuck sessions (>24h).
 */

export type ConnectorStatus =
  | "Available"
  | "Preparing"
  | "Charging"
  | "SuspendedEV"
  | "SuspendedEVSE"
  | "Finishing"
  | "Faulted"
  | "Unavailable"
  | "Reserved";

export type ChargePointStatus = "Online" | "Offline" | "Faulted" | "Unavailable";

export interface ConnectorState {
  connectorId: number;
  status: ConnectorStatus;
  errorCode: string;
  lastStatusChange: Date;
  transactionId?: number;
  meterStart?: number;
}

export interface ChargePointState {
  chargePointId: string;
  status: ChargePointStatus;
  connectors: Map<number, ConnectorState>;
  lastHeartbeat: Date;
  bootTime?: Date;
  firmwareVersion?: string;
  vendor?: string;
  model?: string;
}

// Valid transitions per OCPP 1.6 spec
const VALID_TRANSITIONS: Record<ConnectorStatus, ConnectorStatus[]> = {
  Available: ["Preparing", "Reserved", "Faulted", "Unavailable"],
  Preparing: ["Available", "Charging", "Faulted", "Unavailable"],
  Charging: ["SuspendedEV", "SuspendedEVSE", "Finishing", "Faulted", "Unavailable"],
  SuspendedEV: ["Charging", "Finishing", "Faulted", "Unavailable"],
  SuspendedEVSE: ["Charging", "Finishing", "Faulted", "Unavailable"],
  Finishing: ["Available", "Faulted", "Unavailable"],
  Faulted: ["Unavailable", "Available"],
  Unavailable: ["Available", "Faulted"],
  Reserved: ["Available", "Faulted", "Unavailable"],
};

/**
 * Map OCPP StatusNotification.status -> ConnectorStatus.
 * Bỏ qua unknown, giữ nguyên状态 nếu invalid.
 */
export function mapOcppStatus(ocppStatus: string): ConnectorStatus {
  const valid: Record<string, ConnectorStatus> = {
    Available: "Available",
    Preparing: "Preparing",
    Charging: "Charging",
    SuspendedEV: "SuspendedEV",
    SuspendedEVSE: "SuspendedEVSE",
    Finishing: "Finishing",
    Faulted: "Faulted",
    Unavailable: "Unavailable",
    Reserved: "Reserved",
  };
  return valid[ocppStatus] || "Available";
}

/**
 * Validate transition theo OCPP spec.
 * Trả về new status nếu hợp lệ, null nếu invalid.
 */
export function validateTransition(current: ConnectorStatus, next: ConnectorStatus): ConnectorStatus | null {
  const allowed = VALID_TRANSITIONS[current];
  if (!allowed || !allowed.includes(next)) return null;
  return next;
}

const MAX_CONNECTORS_PER_CHARGE_POINT = 256;

/** Tạo state mới cho charge point */
export function createChargePointState(
  chargePointId: string,
  connectorCount: number
): ChargePointState {
  if (!Number.isInteger(connectorCount) || connectorCount < 0 || connectorCount > MAX_CONNECTORS_PER_CHARGE_POINT) {
    throw new RangeError(`connectorCount must be an integer between 0 and ${MAX_CONNECTORS_PER_CHARGE_POINT}`);
  }
  const connectors = new Map<number, ConnectorState>();
  for (let i = 1; i <= connectorCount; i++) {
    connectors.set(i, {
      connectorId: i,
      status: "Unavailable",
      errorCode: "NoError",
      lastStatusChange: new Date(),
    });
  }
  return {
    chargePointId,
    status: "Offline",
    connectors,
    lastHeartbeat: new Date(),
  };
}

/**
 * Check charge point có bị stuck không (heartbeat quá cũ).
 * @param state Charge point state
 * @param thresholdMs ms threshold (default: 5 phút — OCPP spec interval 30s)
 */
export function isChargePointStale(state: ChargePointState, thresholdMs = 5 * 60 * 1000): boolean {
  return Date.now() - state.lastHeartbeat.getTime() > thresholdMs;
}

/**
 * Get session duration for a connector (if charging).
 * Trả về durationMs hoặc null nếu không có transaction.
 */
export function getConnectorSessionDuration(state: ChargePointState, connectorId: number): number | null {
  const conn = state.connectors.get(connectorId);
  if (!conn?.transactionId) return null;
  return Date.now() - conn.lastStatusChange.getTime();
}
