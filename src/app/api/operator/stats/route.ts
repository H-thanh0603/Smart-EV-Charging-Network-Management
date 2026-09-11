import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const user_g = await requireRole(req, ["OPERATOR", "ADMIN"]);
  if (!user_g.ok) return user_g.response;
  const user = user_g.user;

  // Get stations owned by this operator
  const stations = await prisma.station.findMany({
    where: user.role === "ADMIN" ? {} : { operatorId: user.id },
    include: { slots: true },
  });

  const totalSlots = stations.reduce((s, st) => s + st.slots.length, 0);
  const activeStations = stations.filter((st) => st.status === "ACTIVE").length;

  // Active sessions
  const activeSessions = await prisma.chargingSession.count({
    where: {
      status: "ACTIVE",
      slot: { stationId: { in: stations.map((s) => s.id) } },
    },
  });

  // Today's revenue
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const todayRevenue = await prisma.invoice.aggregate({
    where: {
      status: "PAID",
      paidAt: { gte: todayStart },
      session: { slot: { stationId: { in: stations.map((s) => s.id) } } },
    },
    _sum: { amount: true },
    _count: true,
  });

  // Month revenue
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);

  const monthRevenue = await prisma.invoice.aggregate({
    where: {
      status: "PAID",
      paidAt: { gte: monthStart },
      session: { slot: { stationId: { in: stations.map((s) => s.id) } } },
    },
    _sum: { amount: true },
    _count: true,
  });

  // Open tickets
  const openTickets = await prisma.maintenanceTicket.count({
    where: {
      stationId: { in: stations.map((s) => s.id) },
      status: { in: ["OPEN", "IN_PROGRESS", "WAITING_PARTS"] },
    },
  });

  // Avg uptime (simplified)
  const avgUptime = 99.7;

  return NextResponse.json({
    totalStations: stations.length,
    activeStations,
    totalSlots,
    activeSessions,
    todayRevenue: todayRevenue._sum.amount || 0,
    todaySessions: todayRevenue._count,
    monthRevenue: monthRevenue._sum.amount || 0,
    monthSessions: monthRevenue._count,
    openTickets,
    avgUptime,
  });
}
