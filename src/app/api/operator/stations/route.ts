import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const user_g = await requireRole(req, ["OPERATOR", "ADMIN"]);
  if (!user_g.ok) return user_g.response;
  const user = user_g.user;

  const stations = await prisma.station.findMany({
    where: user.role === "ADMIN" ? {} : { operatorId: user.id },
    include: { slots: true },
    orderBy: { createdAt: "desc" },
  });

  const stationData = await Promise.all(
    stations.map(async (station) => {
      const slots = station.slots;
      const totalSlots = slots.length;
      const availableSlots = slots.filter((s) => s.status === "AVAILABLE").length;

      // Active sessions
      const activeSessions = await prisma.chargingSession.count({
        where: {
          status: "ACTIVE",
          slot: { stationId: station.id },
        },
      });

      // Today's revenue
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      const todayRevenue = await prisma.invoice.aggregate({
        where: {
          status: "PAID",
          paidAt: { gte: todayStart },
          session: { slot: { stationId: station.id } },
        },
        _sum: { amount: true },
      });

      return {
        id: station.id,
        name: station.name,
        address: station.address,
        city: station.city,
        status: station.status,
        totalSlots,
        availableSlots,
        activeSessions,
        todayRevenue: todayRevenue._sum.amount || 0,
        uptime: 99.7,
        lat: station.lat,
        lng: station.lng,
      };
    })
  );

  return NextResponse.json({ stations: stationData });
}
