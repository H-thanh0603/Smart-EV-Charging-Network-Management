/**
 * Revenue Split — phân chia doanh thu giữa station operator và fleet.
 *
 * Mô hình kinh doanh thực tế:
 * - Station operator (chủ trạm): nhận phần trăm theo hợp đồng
 * - Fleet (Xanh SM, Lazada): nhận chiết khấu theo tier
 * - Platform (V-GREEN): lấy phí dịch vụ
 *
 * Công thức:
 *   subtotal = energyKwh × ratePerKwh (theo tariff)
 *   fleetDiscount = subtotal × fleetDiscountRate%
 *   amount = subtotal - fleetDiscount
 *   platformFee = amount × platformFeeRate%
 *   operatorShare = amount - platformFee
 *
 * Revenue split được tính khi invoice tạo ra (finalizeSession)
 * và lưu vào WalletTransaction để đối soát sau.
 */

export interface RevenueSplitConfig {
  platformFeeRate: number; // % platform lấy (mặc định 8%)
  operatorMinGuarantee: number; // VND tối thiểu operator nhận (không chia 0)
}

export const DEFAULT_SPLIT_CONFIG: RevenueSplitConfig = {
  platformFeeRate: 8, // 8% platform fee
  operatorMinGuarantee: 5000, // 5,000 VND minimum
};

export interface RevenueSplitResult {
  subtotal: number; // Tổng trước chiết khấu
  fleetDiscount: number; // Chiết khấu fleet
  amount: number; // Số tiền khách trả
  platformFee: number; // Platform fee
  operatorShare: number; // Operator nhận
  fleetShare: number; // Fleet tiết kiệm được (discount)
  totalPlatformRevenue: number; // Tổng platform thu (fee + fleet discount processing)
}

/**
 * Tính revenue split cho 1 invoice.
 *
 * @param subtotal Tổng tiền trước chiết khấu (VND)
 * @param fleetDiscountRate Chiết khấu fleet (%)
 * @param config Configuration (platform fee rate, minimums)
 */
export function calculateRevenueSplit(
  subtotal: number,
  fleetDiscountRate: number = 0,
  config: RevenueSplitConfig = DEFAULT_SPLIT_CONFIG
): RevenueSplitResult {
  const fleetDiscount = Math.round((subtotal * fleetDiscountRate) / 100);
  const amount = Math.max(subtotal - fleetDiscount, 0);
  const platformFee = Math.round((amount * config.platformFeeRate) / 100);
  const operatorShare = Math.max(amount - platformFee, config.operatorMinGuarantee);
  const effectiveOperatorShare = Math.min(operatorShare, amount);
  const platformFeeEffective = amount - effectiveOperatorShare;

  return {
    subtotal,
    fleetDiscount,
    amount,
    platformFee: platformFeeEffective,
    operatorShare: effectiveOperatorShare,
    fleetShare: fleetDiscount,
    totalPlatformRevenue: platformFeeEffective + fleetDiscount,
  };
}

/**
 * Calculate revenue split cho batch invoices (nightly reconciliation).
 */
export function calculateBatchRevenueSplit(
  invoices: Array<{ subtotal: number; fleetDiscountRate: number }>
): {
  totalSubtotal: number;
  totalFleetDiscount: number;
  totalAmount: number;
  totalPlatformFee: number;
  totalOperatorShare: number;
  splits: RevenueSplitResult[];
} {
  let totalSubtotal = 0;
  let totalFleetDiscount = 0;
  let totalAmount = 0;
  let totalPlatformFee = 0;
  let totalOperatorShare = 0;
  const splits: RevenueSplitResult[] = [];

  for (const inv of invoices) {
    const split = calculateRevenueSplit(inv.subtotal, inv.fleetDiscountRate);
    splits.push(split);
    totalSubtotal += split.subtotal;
    totalFleetDiscount += split.fleetDiscount;
    totalAmount += split.amount;
    totalPlatformFee += split.platformFee;
    totalOperatorShare += split.operatorShare;
  }

  return {
    totalSubtotal,
    totalFleetDiscount,
    totalAmount,
    totalPlatformFee,
    totalOperatorShare,
    splits,
  };
}
