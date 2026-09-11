/**
 * VNPay Payment Integration
 * Docs: https://sandbox.vnpayment.vn/apis/docs/thanh-toan-pay/pay.html
 *
 * Flow:
 * 1. Create payment URL → redirect to VNPay
 * 2. VNPay callback → verify signature → update invoice
 * 3. Return to app
 */

import crypto from "crypto";

// Đọc env lazy (trong hàm) — test set env sau import vẫn nhận
function vnpayCfg() {
  return {
    tmnCode: process.env.VNPAY_TMN_CODE || "",
    hashSecret: process.env.VNPAY_HASH_SECRET || "",
    url: process.env.VNPAY_URL || "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html",
    returnUrl: process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000",
  };
}

export interface VNPayConfig {
  orderId?: string;
  txnRef?: string;
  amount: number; // VND (integer)
  orderInfo: string;
  ipAddress?: string;
  ipAddr?: string;
  locale?: "vn" | "en";
  bankCode?: string; // Optional: NCB, VISA, etc.
}

export interface VNPayCallbackParams {
  vnp_Amount: string;
  vnp_BankCode: string;
  vnp_CardType?: string;
  vnp_OrderInfo: string;
  vnp_PayDate: string;
  vnp_ResponseCode: string;
  vnp_TmnCode: string;
  vnp_TransactionNo: string;
  vnp_TransactionStatus: string;
  vnp_TxnRef: string;
  vnp_SecureHash: string;
  vnp_SecureHashType?: string;
  [key: string]: string | undefined;
}

/**
 * Generate VNPay payment URL
 * Alias: buildVNPayUrl (used by wallet topup)
 */
export function buildVNPayUrl(config: VNPayConfig): string {
  return createVNPayUrl(config);
}

/**
 * Generate VNPay payment URL
 */
export function createVNPayUrl(config: VNPayConfig): string {
  const { tmnCode, hashSecret, url, returnUrl } = vnpayCfg();
  if (!tmnCode || !hashSecret) {
    throw new Error("VNPay credentials not configured");
  }

  const now = new Date();
  const createDate =
    now.getFullYear().toString() +
    String(now.getMonth() + 1).padStart(2, "0") +
    String(now.getDate()).padStart(2, "0") +
    String(now.getHours()).padStart(2, "0") +
    String(now.getMinutes()).padStart(2, "0") +
    String(now.getSeconds()).padStart(2, "0");

  const params: Record<string, string> = {
    vnp_Version: "2.1.0",
    vnp_Command: "pay",
    vnp_TmnCode: tmnCode,
    vnp_Locale: config.locale || "vn",
    vnp_CurrCode: "VND",
    vnp_TxnRef: config.txnRef || config.orderId || "",
    vnp_OrderInfo: config.orderInfo,
    vnp_OrderType: "other",
    vnp_Amount: String(config.amount * 100), // VNPay requires amount * 100
    vnp_ReturnUrl: `${returnUrl}/api/payments/vnpay/callback`,
    vnp_IpAddr: config.ipAddr || config.ipAddress || "",
    vnp_CreateDate: createDate,
  };

  if (config.bankCode) {
    params.vnp_BankCode = config.bankCode;
  }

  // Sort params and build query string
  const sortedKeys = Object.keys(params).sort();
  const queryString = sortedKeys
    .map((key) => `${key}=${encodeURIComponent(params[key])}`)
    .join("&");

  // Sign with HMAC-SHA512
  const hmac = crypto.createHmac("sha512", hashSecret);
  const signed = hmac.update(Buffer.from(queryString, "utf-8")).digest("hex");

  return `${url}?${queryString}&vnp_SecureHash=${signed}`;
}

/**
 * Verify VNPay callback signature
 */
export function verifyVNPayCallback(params: VNPayCallbackParams): boolean {
  const { hashSecret } = vnpayCfg();
  if (!hashSecret) return false;

  const { vnp_SecureHash, vnp_SecureHashType, ...rest } = params;

  // Remove empty params
  const verifyParams: Record<string, string> = {};
  for (const [key, value] of Object.entries(rest)) {
    if (value !== undefined && value !== "") {
      verifyParams[key] = value;
    }
  }

  // Sort and build query string
  const sortedKeys = Object.keys(verifyParams).sort();
  const queryString = sortedKeys
    .map((key) => `${key}=${encodeURIComponent(verifyParams[key])}`)
    .join("&");

  // Verify signature (constant-time compare chống timing attack)
  const hmac = crypto.createHmac("sha512", hashSecret);
  const signed = hmac.update(Buffer.from(queryString, "utf-8")).digest("hex");

  if (!vnp_SecureHash) return false;
  const a = Buffer.from(signed, "hex");
  const b = Buffer.from(String(vnp_SecureHash).toLowerCase(), "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/**
 * Verify VNPay return URL callback
 * Used by /api/payments/vnpay/return and /api/payments/vnpay/ipn
 */
export function verifyVNPayReturn(params: Record<string, string>): {
  valid: boolean;
  txnRef: string;
  status: string;
  responseCode: string;
  bankCode?: string;
  bankTranNo?: string;
} {
  const vnp_SecureHash = params.vnp_SecureHash;
  if (!vnp_SecureHash) {
    return { valid: false, txnRef: "", status: "invalid", responseCode: "97" };
  }

  // Remove hash params
  const verifyParams: Record<string, string> = {};
  for (const [key, value] of Object.entries(params)) {
    if (key !== "vnp_SecureHash" && key !== "vnp_SecureHashType" && value) {
      verifyParams[key] = value;
    }
  }

  // Sort and build query string
  const sortedKeys = Object.keys(verifyParams).sort();
  const queryString = sortedKeys
    .map((key) => `${key}=${encodeURIComponent(verifyParams[key])}`)
    .join("&");

  // Verify signature (constant-time compare chống timing attack)
  const { hashSecret } = vnpayCfg();
  if (!hashSecret) {
    return { valid: false, txnRef: "", status: "invalid", responseCode: "97" };
  }
  const hmac = crypto.createHmac("sha512", hashSecret);
  const signed = hmac.update(Buffer.from(queryString, "utf-8")).digest("hex");

  const a = Buffer.from(signed, "hex");
  const b = Buffer.from(String(vnp_SecureHash).toLowerCase(), "hex");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false, txnRef: "", status: "invalid", responseCode: "97" };
  }

  const responseCode = params.vnp_ResponseCode || "";
  const txnRef = params.vnp_TxnRef || "";
  const bankCode = params.vnp_BankCode;
  const bankTranNo = params.vnp_TransactionNo;

  return {
    valid: true,
    txnRef,
    status: responseCode === "00" ? "success" : "failed",
    responseCode,
    bankCode,
    bankTranNo,
  };
}

/**
 * Parse VNPay response code
 */
export function parseVNPayResponseCode(code: string): { success: boolean; message: string } {
  const responses: Record<string, string> = {
    "00": "Giao dịch thành công",
    "07": "Trừ tiền thành công. Giao dịch bị nghi ngờ (liên quan tới lừa đảo, giao dịch bất thường).",
    "09": "Thẻ/Tài khoản chưa đăng ký dịch vụ InternetBanking tại ngân hàng.",
    "10": "Xác thực không đúng quá 3 lần",
    "11": "Đã hết hạn chờ thanh toán",
    "12": "Thẻ/Tài khoản bị khóa",
    "13": "Sai mật khẩu xác thực giao dịch (OTP)",
    "24": "Khách hàng hủy giao dịch",
    "51": "Tài khoản không đủ số dư",
    "65": "Tài khoản đã vượt quá hạn mức giao dịch trong ngày",
    "75": "Ngân hàng thanh toán đang bảo trì",
    "79": "Nhập sai mật khẩu quá số lần quy định",
    "99": "Lỗi không xác định",
  };

  return {
    success: code === "00",
    message: responses[code] || `Mã lỗi: ${code}`,
  };
}
