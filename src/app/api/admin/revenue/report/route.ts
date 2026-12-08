import type { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { calculateRevenueSplit, calculateBatchRevenueSplit } from "@/lib/revenue-split";
import { getOrSet, CacheTTL } from "@/lib/cache";
import { safeRoute } from "@/lib/validation";

export const dynamic = "force-dynamic";

export const GET = safeRoute(async (req: NextRequest) => {
  const user_g = await requireRole(req, ["ADMIN"]);
  if (!user_g.ok) return user_g.response;

  const searchParams = req.nextUrl.searchParams;
  const period = searchParams.get("period") || "month";
  const stationId = searchParams.get("stationId");

  // Cache 60s theo period+station — query nặng (include session/station), response shape giữ nguyên
  return NextResponse.json(await getOrSet(`revenue:report:${period}:${stationId || "all"}`, () => buildReport(period, stationId), CacheTTL.SHORT));
});

async function buildReport(period: string, stationId: string | null) {

  const now = new Date();
  const start = new Date();
  if (period === "day") start.setDate(now.getDate() - 1);
  else if (period === "week") start.setDate(now.getDate() - 7);
  else start.setMonth(now.getMonth() - 1);

  const where: Prisma.InvoiceWhereInput = { status: "PAID", paidAt: { gte: start } };
  if (stationId) {
    where.session = { slot: { stationId } };
  }

  const invoices = await prisma.invoice.findMany({
    where,
    include: {
      session: { include: { slot: { include: { station: true } } } },
      user: { select: { id: true, name: true, email: true, fleetId: true } },
    },
    orderBy: { paidAt: "desc" },
  });

  // Calculate revenue split for each invoice
  const splits = invoices.map((inv) => {
    const fleetDiscountRate = inv.user.fleetId ? 15 : 0; // Default fleet rate
    const split = calculateRevenueSplit(inv.subtotal || inv.amount, fleetDiscountRate);
    return {
      invoiceId: inv.id,
      invoiceNo: inv.invoiceNo,
      stationName: inv.session?.slot?.station?.name || "Unknown",
      customerName: inv.user.name,
      energyKwh: inv.energyKwh,
      subtotal: split.subtotal,
      fleetDiscount: split.fleetDiscount,
      amount: split.amount,
      platformFee: split.platformFee,
      operatorShare: split.operatorShare,
      paidAt: inv.paidAt,
    };
  });

  const batch = calculateBatchRevenueSplit(
    invoices.map((inv) => ({
      subtotal: inv.subtotal || inv.amount,
      fleetDiscountRate: inv.user.fleetId ? 15 : 0,
    }))
  );

  // Group by station
  const byStation: Record<string, { revenue: number; sessions: number; platformFee: number }> = {};
  for (const s of splits) {
    if (!byStation[s.stationName]) {
      byStation[s.stationName] = { revenue: 0, sessions: 0, platformFee: 0 };
    }
    byStation[s.stationName].revenue += s.amount;
    byStation[s.stationName].sessions++;
    byStation[s.stationName].platformFee += s.platformFee;
  }

  return {
    period,
    totalRevenue: batch.totalAmount,
    totalPlatformFee: batch.totalPlatformFee,
    totalOperatorShare: batch.totalOperatorShare,
    totalFleetDiscount: batch.totalFleetDiscount,
    totalSessions: invoices.length,
    byStation,
    splits: splits.slice(0, 100), // cap at 100 for response size
  };
}
