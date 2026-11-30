// Phase G: OCPP backend + business logic tests
import { test, describe } from "node:test";
import assert from "node:assert";
import {
  calculateRevenueSplit,
  calculateBatchRevenueSplit,
  DEFAULT_SPLIT_CONFIG,
} from "../src/lib/revenue-split";
import {
  calculateDynamicPricing,
  getOccupancyInfo,
  estimateSessionCost,
} from "../src/lib/pricing";
import {
  validateOnboardingStep,
  getNextStatus,
  getAllowedTransitions,
  generateInspectionChecklist,
} from "../src/lib/onboarding";
import {
  validateDispute,
  calculateRefund,
  checkSLAViolation,
  getDisputeSLA,
  getAllowedDisputeTransitions,
} from "../src/lib/dispute";
import {
  calculateUptime,
  getSLAStatus,
  calculateMTBF,
  calculateMTTR,
} from "../src/lib/sla";
import {
  mapOcppStatus,
  validateTransition,
  createChargePointState,
  isChargePointStale,
} from "../src/ocpp/state-machine";

// ═══════════════════════════════════════════════
// Revenue Split
// ═══════════════════════════════════════════════

describe("Revenue Split", () => {
  test("Không fleet discount — platform lấy 8%", () => {
    const result = calculateRevenueSplit(100000, 0);
    assert.equal(result.subtotal, 100000);
    assert.equal(result.fleetDiscount, 0);
    assert.equal(result.amount, 100000);
    assert.equal(result.platformFee, 8000);
    assert.equal(result.operatorShare, 92000);
  });

  test("Fleet discount 15% + platform 8%", () => {
    const result = calculateRevenueSplit(100000, 15);
    assert.equal(result.fleetDiscount, 15000);
    assert.equal(result.amount, 85000);
    assert.equal(result.platformFee, 6800);
    assert.equal(result.operatorShare, 78200);
  });

  test("Min guarantee cho operator", () => {
    const result = calculateRevenueSplit(10000, 0);
    // 10000 * 8% = 800 fee, 9200 operator — above min guarantee
    assert.ok(result.operatorShare >= DEFAULT_SPLIT_CONFIG.operatorMinGuarantee);
  });

  test("Batch revenue split", () => {
    const invoices = [
      { subtotal: 100000, fleetDiscountRate: 0 },
      { subtotal: 200000, fleetDiscountRate: 15 },
    ];
    const batch = calculateBatchRevenueSplit(invoices);
    assert.equal(batch.splits.length, 2);
    assert.ok(batch.totalAmount > 0);
    assert.ok(batch.totalPlatformFee > 0);
  });
});

// ═══════════════════════════════════════════════
// Dynamic Pricing
// ═══════════════════════════════════════════════

describe("Dynamic Pricing", () => {
  test("Demand response — occupancy cao → giá tăng", () => {
    const low = calculateDynamicPricing({
      hour: 14, dayOfWeek: 3, isHoliday: false,
      activeSessionsAtStation: 2, totalSlotsAtStation: 8,
      baseRatePerKwh: 3210, isPeak: false,
    });
    const high = calculateDynamicPricing({
      hour: 14, dayOfWeek: 3, isHoliday: false,
      activeSessionsAtStation: 7, totalSlotsAtStation: 8,
      baseRatePerKwh: 3210, isPeak: false,
    });
    assert.ok(high.finalRate > low.finalRate, "High occupancy should cost more");
  });

  test("Occupancy info labels", () => {
    assert.equal(getOccupancyInfo(1, 10).label, "Trống");
    assert.equal(getOccupancyInfo(5, 10).label, "Vừa phải");
    assert.equal(getOccupancyInfo(8, 10).label, "Đông");
    assert.equal(getOccupancyInfo(10, 10).label, "Hết chỗ");
  });

  test("Session cost estimate", () => {
    const est = estimateSessionCost(30, 14, 1, 3210, false);
    assert.ok(est.minCost < est.estimatedCost);
    assert.ok(est.estimatedCost < est.maxCost);
  });
});

// ═══════════════════════════════════════════════
// Onboarding
// ═══════════════════════════════════════════════

describe("Station Onboarding", () => {
  test("DRAFT thiếu fields → invalid", () => {
    const result = validateOnboardingStep("DRAFT", { name: "Test" });
    assert.equal(result.valid, false);
    assert.ok(result.missing.length > 0);
  });

  test("DRAFT đủ fields → valid", () => {
    const result = validateOnboardingStep("DRAFT", {
      name: "Test", address: "123 ABC", city: "HCM",
      lat: 10.7, lng: 106.7, openHours: "24/7",
    });
    assert.equal(result.valid, true);
  });

  test("Flow: DRAFT → PENDING_REVIEW → ACTIVE", () => {
    assert.equal(getNextStatus("DRAFT"), "PENDING_REVIEW");
    assert.equal(getNextStatus("PENDING_REVIEW"), "UNDER_INSPECTION");
    assert.equal(getNextStatus("UNDER_INSPECTION"), "CONFIGURING");
    assert.equal(getNextStatus("CONFIGURING"), "TESTING");
    assert.equal(getNextStatus("TESTING"), "ACTIVE");
    assert.equal(getNextStatus("ACTIVE"), null);
  });

  test("Inspection checklist có 10 items", () => {
    const checklist = generateInspectionChecklist();
    assert.equal(checklist.length, 10);
  });

  test("REJECTED → back to DRAFT", () => {
    assert.equal(getNextStatus("REJECTED"), "DRAFT");
  });
});

// ═══════════════════════════════════════════════
// Dispute Resolution
// ═══════════════════════════════════════════════

describe("Dispute Resolution", () => {
  test("Validate dispute — valid", () => {
    const result = validateDispute({
      category: "PAYMENT_ERROR",
      description: "Trừ tiền nhưng không sạc được",
    });
    assert.equal(result.valid, true);
  });

  test("Validate dispute — invalid category", () => {
    const result = validateDispute({
      category: "INVALID",
      description: "Test description that is long enough",
    });
    assert.equal(result.valid, false);
  });

  test("Validate dispute — description quá ngắn", () => {
    const result = validateDispute({
      category: "PAYMENT_ERROR",
      description: "short",
    });
    assert.equal(result.valid, false);
  });

  test("Refund calculation — PAYMENT_ERROR → 100%", () => {
    const refund = calculateRefund("PAYMENT_ERROR", 100000);
    assert.equal(refund.refundAmount, 100000);
  });

  test("Refund calculation — STATION_OFFLINE → 100%", () => {
    const refund = calculateRefund("STATION_OFFLINE", 80000);
    assert.equal(refund.refundAmount, 80000);
  });

  test("Refund calculation — CHARGING_ERROR với evidence", () => {
    const refund = calculateRefund("CHARGING_ERROR", 100000, {
      energyKwh: 30, actualEnergyKwh: 20,
    });
    // 10 kWh overcharged / 30 kWh = 33.3% → ~33333 VND
    assert.ok(refund.refundAmount > 0);
    assert.ok(refund.refundAmount < 100000);
  });

  test("SLA check — violation", () => {
    const dispute = {
      id: "1", userId: "u1", category: "PAYMENT_ERROR" as const,
      description: "Test", status: "OPEN" as const,
      createdAt: new Date(Date.now() - 5 * 3600000), // 5h ago
      updatedAt: new Date(),
    };
    const sla = getDisputeSLA("PAYMENT_ERROR");
    assert.equal(sla.response, 2); // 2h SLA
    const violation = checkSLAViolation(dispute);
    assert.equal(violation.violated, true);
  });

  test("Allowed transitions from OPEN", () => {
    const transitions = getAllowedDisputeTransitions("OPEN");
    assert.ok(transitions.includes("UNDER_REVIEW"));
  });
});

// ═══════════════════════════════════════════════
// SLA Management
// ═══════════════════════════════════════════════

describe("SLA Management", () => {
  test("Uptime calculation", () => {
    assert.equal(calculateUptime(1000, 10), 99.0);
    assert.equal(calculateUptime(1000, 0), 100);
    assert.equal(calculateUptime(0, 0), 100);
  });

  test("SLA status — OK", () => {
    const status = getSLAStatus("UPTIME", 99.7);
    assert.equal(status.status, "OK");
  });

  test("SLA status — WARNING", () => {
    const status = getSLAStatus("UPTIME", 98.5);
    assert.equal(status.status, "WARNING");
  });

  test("SLA status — VIOLATED", () => {
    const status = getSLAStatus("UPTIME", 97.0);
    assert.equal(status.status, "VIOLATED");
  });

  test("MTBF calculation", () => {
    const mtbf = calculateMTBF(10000, 5); // 10000 min, 5 failures
    assert.equal(mtbf, 2000);
  });

  test("MTTR calculation", () => {
    const mttr = calculateMTTR(500, 10); // 500 min repair, 10 repairs
    assert.equal(mttr, 50);
  });
});

// ═══════════════════════════════════════════════
// OCPP State Machine
// ═══════════════════════════════════════════════

describe("OCPP State Machine", () => {
  test("Map OCPP status", () => {
    assert.equal(mapOcppStatus("Available"), "Available");
    assert.equal(mapOcppStatus("Charging"), "Charging");
    assert.equal(mapOcppStatus("Faulted"), "Faulted");
    assert.equal(mapOcppStatus("Unknown"), "Available");
  });

  test("Valid transitions", () => {
    assert.equal(validateTransition("Available", "Preparing"), "Preparing");
    assert.equal(validateTransition("Available", "Charging"), null);
    assert.equal(validateTransition("Charging", "Finishing"), "Finishing");
    assert.equal(validateTransition("Faulted", "Available"), "Available");
  });

  test("Create charge point state", () => {
    const state = createChargePointState("CP-001", 4);
    assert.equal(state.chargePointId, "CP-001");
    assert.equal(state.connectors.size, 4);
    assert.equal(state.status, "Offline");
  });

  test("Create charge point state rejects invalid connector counts", () => {
    for (const count of [-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, 257]) {
      assert.throws(() => createChargePointState("CP-001", count), RangeError);
    }
  });

  test("Stale detection", () => {
    const state = createChargePointState("CP-001", 2);
    state.lastHeartbeat = new Date(Date.now() - 10 * 60 * 1000); // 10 min ago
    assert.equal(isChargePointStale(state), true);
    state.lastHeartbeat = new Date();
    assert.equal(isChargePointStale(state), false);
  });
});
