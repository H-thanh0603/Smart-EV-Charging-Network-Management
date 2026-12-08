import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyVNPayCallback, parseVNPayResponseCode, type VNPayCallbackParams } from "@/lib/vnpay";
import { logger } from "@/lib/logger";
import { releaseHold } from "@/lib/billing";

export const dynamic = "force-dynamic";

/**
 * GET /api/payments/vnpay/callback?vnp_...=...
 * VNPay redirects here after payment.
 * Verify signature → update invoice → redirect to success/fail page.
 */
export async function GET(req: NextRequest) {
  const log = logger.request(req);
  const { searchParams } = new URL(req.url);

  // Convert URLSearchParams to object
  const params: Record<string, string> = {};
  searchParams.forEach((value, key) => {
    params[key] = value;
  });

  const callbackParams = params as unknown as VNPayCallbackParams;

  // Verify signature
  const isValid = verifyVNPayCallback(callbackParams);
  if (!isValid) {
    log.error("VNPay callback: invalid signature", { txnRef: params.vnp_TxnRef });
    return NextResponse.redirect(new URL("/payment/failed?reason=invalid_signature", req.url));
  }

  const { vnp_TxnRef, vnp_ResponseCode, vnp_TransactionNo, vnp_Amount } = params;
  const response = parseVNPayResponseCode(vnp_ResponseCode);

  log.info("VNPay callback", {
    orderId: vnp_TxnRef,
    responseCode: vnp_ResponseCode,
    transactionNo: vnp_TransactionNo,
    success: response.success,
  });

  // Find the invoice
  const invoice = await prisma.invoice.findFirst({
    where: { invoiceNo: vnp_TxnRef },
    select: { id: true, sessionId: true, amount: true, status: true },
  });

  if (!invoice) {
    log.error("VNPay callback: invoice not found", { orderId: vnp_TxnRef });
    return NextResponse.redirect(new URL("/payment/failed?reason=invoice_not_found", req.url));
  }

  if (invoice.status === "PAID") {
    // Already processed (idempotent)
    return NextResponse.redirect(new URL(`/sessions/${invoice.sessionId}?paid=true`, req.url));
  }

  if (response.success) {
    // Verify amount matches
    const expectedAmount = invoice.amount * 100; // VNPay uses amount * 100
    if (String(expectedAmount) !== vnp_Amount) {
      log.error("VNPay callback: amount mismatch", {
        orderId: vnp_TxnRef,
        expected: expectedAmount,
        received: vnp_Amount,
      });
      return NextResponse.redirect(new URL("/payment/failed?reason=amount_mismatch", req.url));
    }

    // Atomic claim UNPAID -> PAID + giải phóng hold (nếu còn) trong cùng transaction
    await prisma.$transaction(async (tx) => {
      const claimed = await tx.invoice.updateMany({
        where: { id: invoice.id, status: "UNPAID" },
        data: {
          status: "PAID",
          paidAt: new Date(),
          paymentMethod: "VNPAY",
        },
      });
      if (claimed.count === 0) return;

      await releaseHold(tx, invoice.sessionId);
      const session = await tx.chargingSession.findUnique({
        where: { id: invoice.sessionId },
        select: { status: true, slotId: true },
      });
      if (session && session.status === "ACTIVE") {
        await tx.chargingSession.updateMany({
          where: { id: invoice.sessionId, status: "ACTIVE" },
          data: { status: "COMPLETED", endTime: new Date() },
        });
        await tx.slot.update({ where: { id: session.slotId }, data: { status: "AVAILABLE" } });
      }
    });

    log.info("VNPay payment successful", { orderId: vnp_TxnRef, amount: invoice.amount });

    return NextResponse.redirect(new URL(`/sessions/${invoice.sessionId}?paid=true`, req.url));
  } else {
    log.warn("VNPay payment failed", { orderId: vnp_TxnRef, code: vnp_ResponseCode });
    // Giữ invoice ở trạng thái UNPAID (không đặt FAILED để không vượt assertNoBillingBlock)
    return NextResponse.redirect(
      new URL(`/payment/failed?reason=${response.message}`, req.url)
    );
  }
}
