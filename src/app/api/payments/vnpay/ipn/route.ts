import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyVNPayReturn } from "@/lib/vnpay";

export async function GET(req: NextRequest) {
  const params = Object.fromEntries(req.nextUrl.searchParams.entries());
  const result = verifyVNPayReturn(params);

  if (!result.valid) return NextResponse.json({ RspCode: "97", Message: "Invalid signature" });

  const payment = await prisma.payment.findUnique({ where: { txnRef: result.txnRef } });
  if (!payment) return NextResponse.json({ RspCode: "01", Message: "Order not found" });

  if (payment.amount * 100 !== parseInt(params.vnp_Amount)) {
    return NextResponse.json({ RspCode: "04", Message: "Amount mismatch" });
  }

  if (payment.status === "SUCCESS") {
    return NextResponse.json({ RspCode: "02", Message: "Already updated" });
  }

  if (result.status === "success") {
    const failed = await prisma.$transaction(async (tx) => {
      // M10: claim 1 lần chống double-credit với /return
      const claimed = await tx.payment.updateMany({
        where: { id: payment.id, status: "PENDING" },
        data: {
          status: "SUCCESS",
          responseCode: result.responseCode,
          bankCode: result.bankCode,
          bankTranNo: result.bankTranNo,
          paidAt: new Date(),
        }
      });
      if (claimed.count === 0) return true;
      const wallet = await tx.wallet.upsert({
        where: { userId: payment.userId },
        update: { balance: { increment: payment.amount } },
        create: { userId: payment.userId, balance: payment.amount },
      });
      await tx.walletTransaction.create({
        data: { userId: payment.userId, type: "TOPUP", amount: payment.amount, balance: wallet.balance, note: `Nạp qua VNPay (IPN)`, paymentId: payment.id }
      });
      return false;
    });
    if (failed) return NextResponse.json({ RspCode: "02", Message: "Already updated" });
  } else {
    // Chỉ PENDING -> FAILED: không bao giờ ghi đè SUCCESS đã thanh toán
    await prisma.payment.updateMany({
      where: { id: payment.id, status: "PENDING" },
      data: { status: "FAILED", responseCode: result.responseCode },
    });
  }

  return NextResponse.json({ RspCode: "00", Message: "Success" });
}
