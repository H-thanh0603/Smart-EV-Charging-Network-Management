import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth";

// Hoàn tiền hóa đơn đã thanh toán về ví. Chỉ ADMIN sau khi duyệt dispute —
// khách không được tự refund năng lượng đã tiêu thụ.
// Mỗi hóa đơn chỉ refund 1 lần (status PAID → REFUNDED).
export async function POST(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const u = await getAuthUser(req);
  if (!u) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const invoice = await prisma.invoice.findUnique({ where: { id: params.id } });
  if (!invoice) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (u.role !== "ADMIN")
    return NextResponse.json({ error: "Chỉ quản trị viên mới được duyệt hoàn tiền" }, { status: 403 });

  try {
    await prisma.$transaction(async (tx) => {
      // Claim 1 lần: 2 request refund song song chỉ 1 lần cộng ví
      const claimed = await tx.invoice.updateMany({
        where: { id: invoice.id, status: "PAID" },
        data: { status: "REFUNDED" },
      });
      if (claimed.count === 0) throw new Error("NOT_REFUNDABLE");

      const wallet = await tx.wallet.upsert({
        where: { userId: invoice.userId },
        update: { balance: { increment: invoice.amount } },
        create: { userId: invoice.userId, balance: invoice.amount },
      });
      await tx.walletTransaction.create({
        data: {
          userId: invoice.userId,
          type: "REFUND",
          amount: invoice.amount,
          balance: wallet.balance,
          note: `Hoàn tiền hóa đơn ${invoice.invoiceNo || invoice.id.slice(-6)}`,
        },
      });
    });
    return NextResponse.json({ success: true, amount: invoice.amount });
  } catch (e: unknown) {
    if (e instanceof Error && e.message === "NOT_REFUNDABLE")
      return NextResponse.json({ error: "Hóa đơn không thể hoàn tiền" }, { status: 400 });
    return NextResponse.json({ error: "Lỗi hoàn tiền" }, { status: 500 });
  }
}
