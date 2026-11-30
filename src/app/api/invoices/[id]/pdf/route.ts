import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth";

export async function GET(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const u = await getAuthUser(req);
  if (!u) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const inv = await prisma.invoice.findUnique({
    where: { id: params.id },
    // Chỉ select trường công khai — KHÔNG include user:true (sẽ leak password hash + reset token)
    include: {
      user: { select: { id: true, name: true, email: true, phone: true } },
      session: { include: { slot: { include: { station: true } } } }
    }
  });
  if (!inv || (inv.userId !== u.id && u.role !== "ADMIN")) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Return print-friendly HTML; client uses window.print() to convert to PDF
  return NextResponse.json({
    invoice: inv,
    invoiceNo: inv.invoiceNo || `EV${inv.id.slice(-8).toUpperCase()}`,
  });
}
