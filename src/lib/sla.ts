/**
 * SLA Management — Service Level Agreement cho EV charging network.
 *
 * SLA metrics cho vận hành thực tế:
 * 1. Uptime SLA: % thời gian trạm hoạt động (target: 99.5%)
 * 2. Response SLA: thời gian xử lý sự cố (target: <4h cho HIGH, <24h cho MEDIUM)
 * 3. Charging SLA: thời gian sạc trung bình (target: <45 phút DC, <4h AC)
 * 4. Payment SLA: thời gian hoàn tiền (target: <24h)
 * 5. Support SLA: thời gian phản hồi khách hàng (target: <2h)
 *
 * Monitoring:
 * - Tính uptime realtime từ heartbeat của charge point
 * - Track MTBF (Mean Time Between Failures) và MTTR (Mean Time To Repair)
 * - Dashboard alert khi SLA bị vi phạm
 */

export type SLAMetric =
  | "UPTIME"
  | "CHARGING_DURATION"
  | "RESPONSE_TIME"
  | "PAYMENT_PROCESSING"
  | "SUPPORT_RESPONSE";

export interface SLATarget {
  metric: SLAMetric;
  target: number; // milliseconds hoặc percentage
  unit: "ms" | "percent" | "minutes";
  warningThreshold: number; // % of target that triggers warning
  criticalThreshold: number; // % of target that triggers critical alert
}

export const SLA_TARGETS: Record<SLAMetric, SLATarget> = {
  UPTIME: {
    metric: "UPTIME",
    target: 99.5, // 99.5% uptime
    unit: "percent",
    warningThreshold: 99.0, // Warning khi <99.0%
    criticalThreshold: 98.0, // Critical khi <98.0%
  },
  CHARGING_DURATION: {
    metric: "CHARGING_DURATION",
    target: 45, // 45 phút DC charging
    unit: "minutes",
    warningThreshold: 60, // Warning khi >60 phút
    criticalThreshold: 90, // Critical khi >90 phút
  },
  RESPONSE_TIME: {
    metric: "RESPONSE_TIME",
    target: 4 * 3600000, // 4 giờ
    unit: "ms",
    warningThreshold: 0.8, // Warning khi >80% SLA
    criticalThreshold: 0.95, // Critical khi >95% SLA
  },
  PAYMENT_PROCESSING: {
    metric: "PAYMENT_PROCESSING",
    target: 24 * 3600000, // 24 giờ
    unit: "ms",
    warningThreshold: 0.8,
    criticalThreshold: 0.95,
  },
  SUPPORT_RESPONSE: {
    metric: "SUPPORT_RESPONSE",
    target: 2 * 3600000, // 2 giờ
    unit: "ms",
    warningThreshold: 0.8,
    criticalThreshold: 0.95,
  },
};

export interface SLAMeasurement {
  metric: SLAMetric;
  value: number;
  timestamp: Date;
  stationId?: string;
}

export interface SLAStatus {
  metric: SLAMetric;
  target: SLATarget;
  currentValue: number;
  status: "OK" | "WARNING" | "CRITICAL" | "VIOLATED";
  percentOfTarget: number;
}

/**
 * Calculate uptime từ heartbeat data.
 */
export function calculateUptime(
  totalMinutes: number,
  offlineMinutes: number
): number {
  if (totalMinutes === 0) return 100;
  return Math.round(((totalMinutes - offlineMinutes) / totalMinutes) * 1000) / 10;
}

/**
 * Get SLA status cho 1 metric.
 */
export function getSLAStatus(
  metric: SLAMetric,
  currentValue: number
): SLAStatus {
  const target = SLA_TARGETS[metric];

  let status: SLAStatus["status"] = "OK";
  let percentOfTarget = 0;

  if (target.unit === "percent") {
    // Uptime: higher is better
    percentOfTarget = currentValue;
    if (currentValue < target.criticalThreshold) {
      status = "VIOLATED";
    } else if (currentValue < target.warningThreshold) {
      status = "WARNING";
    }
  } else {
    // Duration: lower is better
    percentOfTarget = currentValue / target.target;
    if (percentOfTarget > 1) {
      status = "VIOLATED";
    } else if (percentOfTarget > target.warningThreshold) {
      status = "WARNING";
    }
    if (percentOfTarget > target.criticalThreshold) {
      status = "CRITICAL";
    }
  }

  return {
    metric,
    target,
    currentValue,
    status,
    percentOfTarget: Math.round(percentOfTarget * 100) / 100,
  };
}

/**
 * Calculate MTBF (Mean Time Between Failures) từ maintenance tickets.
 */
export function calculateMTBF(
  operationalMinutes: number,
  failureCount: number
): number {
  if (failureCount === 0) return operationalMinutes; // No failures = infinite MTBF
  return Math.round(operationalMinutes / failureCount);
}

/**
 * Calculate MTTR (Mean Time To Repair) từ maintenance tickets.
 */
export function calculateMTTR(
  totalRepairMinutes: number,
  repairCount: number
): number {
  if (repairCount === 0) return 0;
  return Math.round(totalRepairMinutes / repairCount);
}

/**
 * Generate SLA report cho 1 station.
 */
export function generateSLAReport(
  stationId: string,
  measurements: SLAMeasurement[]
): {
  stationId: string;
  metrics: SLAStatus[];
  overallStatus: "OK" | "WARNING" | "CRITICAL";
  recommendations: string[];
} {
  const metrics: SLAStatus[] = [];
  const recommendations: string[] = [];

  for (const [metricKey, target] of Object.entries(SLA_TARGETS)) {
    const metric = metricKey as SLAMetric;
    const m = measurements.find((x) => x.metric === metric);
    if (m) {
      const status = getSLAStatus(metric, m.value);
      metrics.push(status);

      if (status.status === "VIOLATED") {
        recommendations.push(`${metric}: SLA bị vi phạm. Cần hành động ngay.`);
      } else if (status.status === "WARNING") {
        recommendations.push(`${metric}: Gần ngưỡng. Cần theo dõi.`);
      }
    }
  }

  const overallStatus = metrics.some((m) => m.status === "VIOLATED")
    ? "CRITICAL"
    : metrics.some((m) => m.status === "WARNING")
      ? "WARNING"
      : "OK";

  return { stationId, metrics, overallStatus, recommendations };
}
