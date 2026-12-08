/**
 * Station Onboarding Workflow — quy trình đăng ký trạm sạc mới.
 *
 * Quy trình thực tế:
 *   1. Submit: chủ trạm submit thông tin (name, address, lat/lng, etc.)
 *   2. Review: admin review, yêu cầu bổ sung nếu thiếu
 *   3. Inspection: technician đến kiểm tra thực tế
 *   4. Config: cấu hình trạm (slots, connectors, tariff)
 *   5. Test: test OCPP connection với charge point
 *   6. Active: trạm go-live, hiển thị trên bản đồ
 *
 * Status flow:
 *   DRAFT → PENDING_REVIEW → UNDER_INSPECTION → CONFIGURING → TESTING → ACTIVE
 *   → DRAFT (rejected, need rework)
 *   → SUSPENDED (vi phạm, tạm ngưng)
 *   → DEACTIVATED (chủ trạm yêu cầu tắt)
 */

export type OnboardingStatus =
  | "DRAFT"
  | "PENDING_REVIEW"
  | "UNDER_INSPECTION"
  | "CONFIGURING"
  | "TESTING"
  | "ACTIVE"
  | "REJECTED"
  | "SUSPENDED"
  | "DEACTIVATED";

export interface OnboardingStep {
  status: OnboardingStatus;
  requiredFields: string[];
  description: string;
}

// Workflow definition
export const ONBOARDING_STEPS: OnboardingStep[] = [
  {
    status: "DRAFT",
    requiredFields: ["name", "address", "city", "lat", "lng", "openHours"],
    description: "Chủ trạm điền thông tin cơ bản",
  },
  {
    status: "PENDING_REVIEW",
    requiredFields: [],
    description: "Admin review thông tin, yêu cầu bổ sung nếu cần",
  },
  {
    status: "UNDER_INSPECTION",
    requiredFields: ["inspectionReport"],
    description: "Technician đến kiểm tra thực tế tại hiện trường",
  },
  {
    status: "CONFIGURING",
    requiredFields: ["slotCount", "connectorTypes", "tariffId"],
    description: "Cấu hình trụ sạc, connector, giá cước",
  },
  {
    status: "TESTING",
    requiredFields: ["testSessionId"],
    description: "Test OCPP connection, thử sạc 1 phiên",
  },
  {
    status: "ACTIVE",
    requiredFields: [],
    description: "Trạm go-live, hiển thị trên bản đồ",
  },
];

/**
 * Validate station data cho 1 step.
 */
export function validateOnboardingStep(
  status: OnboardingStatus,
  data: Record<string, unknown>
): { valid: boolean; missing: string[] } {
  const step = ONBOARDING_STEPS.find((s) => s.status === status);
  if (!step) return { valid: false, missing: ["Unknown status"] };

  const missing = step.requiredFields.filter((f) => !data[f]);
  return { valid: missing.length === 0, missing };
}

/**
 * Get next status trong workflow.
 */
export function getNextStatus(current: OnboardingStatus): OnboardingStatus | null {
  const flow: Record<OnboardingStatus, OnboardingStatus | null> = {
    DRAFT: "PENDING_REVIEW",
    PENDING_REVIEW: "UNDER_INSPECTION",
    UNDER_INSPECTION: "CONFIGURING",
    CONFIGURING: "TESTING",
    TESTING: "ACTIVE",
    ACTIVE: null,
    REJECTED: "DRAFT",
    SUSPENDED: "DRAFT",
    DEACTIVATED: null,
  };
  return flow[current] ?? null;
}

/**
 * Get allowed transitions từ 1 status.
 */
export function getAllowedTransitions(status: OnboardingStatus): OnboardingStatus[] {
  const transitions: Record<OnboardingStatus, OnboardingStatus[]> = {
    DRAFT: ["PENDING_REVIEW"],
    PENDING_REVIEW: ["UNDER_INSPECTION", "REJECTED", "DRAFT"],
    UNDER_INSPECTION: ["CONFIGURING", "REJECTED", "PENDING_REVIEW"],
    CONFIGURING: ["TESTING", "UNDER_INSPECTION"],
    TESTING: ["ACTIVE", "CONFIGURING", "SUSPENDED"],
    ACTIVE: ["SUSPENDED", "DEACTIVATED"],
    REJECTED: ["DRAFT"],
    SUSPENDED: ["ACTIVE", "DEACTIVATED"],
    DEACTIVATED: [],
  };
  return transitions[status] || [];
}

/**
 * Generate checklist cho technician inspection.
 */
export function generateInspectionChecklist(): string[] {
  return [
    "Kiểm tra vị trí trạm (lat/lng chính xác, không trùng lặp)",
    "Kiểm tra nguồn điện (công suất, ổn định, CB/ELB)",
    "Kiểm tra hạ tầng (mái che, đèn, camera, biển báo)",
    "Kiểm tra trạm sạc vật lý (connector, cáp, RFID reader)",
    "Test OCPP connection (BootNotification, StatusNotification)",
    "Test sạc thử (StartTransaction → MeterValues → StopTransaction)",
    "Kiểm tra biển hiệu, QR code, hướng dẫn sử dụng",
    "Xác nhận giờ hoạt động, số điện thoại liên hệ",
    "Chụp ảnh hiện trường (min 5 ảnh)",
    "Ký xác nhận kiểm tra",
  ];
}
