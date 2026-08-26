import crypto from "crypto";

/**
 * Sinh mã giao dịch / số hoá đơn duy nhất.
 * Trước đây dùng Date.now() + Math.random() (1–3 chữ số) — dễ collision khi
 * nhiều request cùng ms, chỉ nhờ unique constraint đỡ (rơi ra 500).
 */
export function genTxnRef(prefix = "EV") {
  return `${prefix}${Date.now().toString(36).toUpperCase()}${crypto.randomBytes(5).toString("hex").toUpperCase()}`;
}

export const genInvoiceNo = () => genTxnRef("EV");
