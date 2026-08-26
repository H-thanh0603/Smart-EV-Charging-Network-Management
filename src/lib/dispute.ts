/**
 * Dispute Resolution — xử lý khiếu nại khách hàng.
 *
 * Loại khiếu nại phổ biến trong EV charging:
 * 1. Charging session không đúng (sai kWh, sai tiền)
 * 2. Payment fail nhưng trừ tiền
 * 3. Trạm không hoạt động nhưng tính phí
 * 4. Voucher/loyalty không áp dụng được
 * 5. Trạm bị lỗi, xe không sạc được
 * 6. Hóa đơn trùng lặp
 *
 * Workflow:
 *   OPEN → UNDER_REVIEW → EVIDENCE_COLLECTION → RESOLUTION → CLOSED
 *                                    ↓
 *                              ESCALATED (case phức tạp)
 *                                    ↓
 *                              REFUNDED / COMPENSATED / REJECTED
 */

export type DisputeStatus =
  | "OPEN"
  | "UNDER_REVIEW"
  | "EVIDENCE_COLLECTION"
  | "RESOLUTION"
  | "ESCALATED"
  | "REFUNDED"
  | "COMPENSATED"
  | "REJECTED"
  | "CLOSED";

export type DisputeCategory =
  | "CHARGING_ERROR"
  | "PAYMENT_ERROR"
  | "STATION_OFFLINE"
  | "VOUCHER_ISSUE"
  | "EQUIPMENT_FAULT"
  | "DUPLICATE_INVOICE"
  | "OTHER";

export interface Dispute {
  id: string;
  userId: string;
  sessionId?: string;
  invoiceId?: string;
  category: DisputeCategory;
  description: string;
  status: DisputeStatus;
  resolution?: string;
  refundAmount?: number;
  compensationPoints?: number;
  createdAt: Date;
  updatedAt: Date;
  resolvedAt?: Date;
}

// SLA: thời gian phản hồi theo category
const DISPUTE_SLA_HOURS: Record<DisputeCategory, { response: number; resolution: number }> = {
  PAYMENT_ERROR: { response: 2, resolution: 24 }, // Money issue — nhanh nhất
  CHARGING_ERROR: { response: 4, resolution: 48 },
  STATION_OFFLINE: { response: 4, resolution: 48 },
  EQUIPMENT_FAULT: { response: 24, resolution: 72 },
  VOUCHER_ISSUE: { response: 4, resolution: 24 },
  DUPLICATE_INVOICE: { response: 2, resolution: 24 },
  OTHER: { response: 24, resolution: 120 },
};

/**
 * Get SLA cho 1 category.
 */
export function getDisputeSLA(category: DisputeCategory) {
  return DISPUTE_SLA_HOURS[category];
}

/**
 * Validate dispute creation.
 */
export function validateDispute(data: {
  category: string;
  description: string;
}): { valid: boolean; error?: string } {
  if (!data.category || !Object.keys(DISPUTE_SLA_HOURS).includes(data.category)) {
    return { valid: false, error: "Category không hợp lệ" };
  }
  if (!data.description || data.description.trim().length < 10) {
    return { valid: false, error: "Mô tả phải ít nhất 10 ký tự" };
  }
  return { valid: true };
}

/**
 * Get allowed transitions.
 */
export function getAllowedDisputeTransitions(status: DisputeStatus): DisputeStatus[] {
  const transitions: Record<DisputeStatus, DisputeStatus[]> = {
    OPEN: ["UNDER_REVIEW"],
    UNDER_REVIEW: ["EVIDENCE_COLLECTION", "RESOLUTION", "ESCALATED"],
    EVIDENCE_COLLECTION: ["RESOLUTION", "ESCALATED"],
    RESOLUTION: ["REFUNDED", "COMPENSATED", "REJECTED", "CLOSED"],
    ESCALATED: ["REFUNDED", "COMPENSATED", "REJECTED", "CLOSED"],
    REFUNDED: ["CLOSED"],
    COMPENSATED: ["CLOSED"],
    REJECTED: ["CLOSED"],
    CLOSED: [],
  };
  return transitions[status] || [];
}

/**
 * Calculate refund amount dựa trên category và evidence.
 */
export function calculateRefund(
  category: DisputeCategory,
  originalAmount: number,
  evidence?: { energyKwh?: number; actualEnergyKwh?: number }
): { refundAmount: number; reason: string } {
  switch (category) {
    case "PAYMENT_ERROR":
      return { refundAmount: originalAmount, reason: "Hoàn tiền 100% — payment error" };
    case "CHARGING_ERROR":
      if (evidence?.energyKwh && evidence?.actualEnergyKwh) {
        const overcharged = Math.max(evidence.energyKwh - evidence.actualEnergyKwh, 0);
        const refund = Math.round((overcharged / evidence.energyKwh) * originalAmount);
        return { refundAmount: refund, reason: `Hoàn ${overcharged.toFixed(1)} kWh quáCharge` };
      }
      return { refundAmount: Math.round(originalAmount * 0.5), reason: "Hoàn 50% — không đủ evidence chi tiết" };
    case "STATION_OFFLINE":
      return { refundAmount: originalAmount, reason: "Hoàn tiền 100% — trạm offline" };
    case "DUPLICATE_INVOICE":
      return { refundAmount: originalAmount, reason: "Hoàn tiền 100% — hóa đơn trùng" };
    case "EQUIPMENT_FAULT":
      return { refundAmount: Math.round(originalAmount * 0.3), reason: "Bồi thường 30% — sự cố thiết bị" };
    default:
      return { refundAmount: 0, reason: "Cần review thủ công" };
  }
}

/**
 * Check SLA violation.
 */
export function checkSLAViolation(
  dispute: Dispute,
  now: Date = new Date()
): { violated: boolean; hoursElapsed: number; slaHours: number } {
  const sla = DISPUTE_SLA_HOURS[dispute.category];
  const hoursElapsed = (now.getTime() - dispute.createdAt.getTime()) / 3600000;
  const isResponse = dispute.status === "OPEN" || dispute.status === "UNDER_REVIEW";
  const slaHours = isResponse ? sla.response : sla.resolution;

  return {
    violated: hoursElapsed > slaHours,
    hoursElapsed: Math.round(hoursElapsed * 10) / 10,
    slaHours,
  };
}
