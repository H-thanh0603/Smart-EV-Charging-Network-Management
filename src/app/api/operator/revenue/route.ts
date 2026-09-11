import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const user_g = await requireRole(req, ["OPERATOR", "ADMIN"]);
  if (!user_g.ok) return user_g.response;
  const user = user_g.user;

  // Get operator's station IDs
  const stations = await prisma.station.findMany({
    where: user.role === "ADMIN" ? {} : { operatorId: user.id },
    select: { id: true, name: true },
  });
  const stationIds = stations.map((s) => s.id);

  const now = new Date();
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);

  const weekStart = new Date(now);
  weekStart.setDate(weekStart.getDate() - weekStart.getDay());
  weekStart.setHours(0, 0, 0, 0);

  const monthStart = new Date(now);
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);

  // Today
  const today = await prisma.invoice.aggregate({
    where: {
      status: "PAID",
      paidAt: { gte: todayStart },
      session: { slot: { stationId: { in: stationIds } } },
    },
    _sum: { amount: true },
    _count: true,
  });

  const todayEnergy = await prisma.chargingSession.aggregate({
    where: {
      status: "COMPLETED",
      endTime: { gte: todayStart },
      slot: { stationId: { in: stationIds } },
    },
    _sum: { energyKwh: true },
  });

  // Week
  const week = await prisma.invoice.aggregate({
    where: {
      status: "PAID",
      paidAt: { gte: weekStart },
      session: { slot: { stationId: { in: stationIds } } },
    },
    _sum: { amount: true },
    _count: true,
  });

  const weekEnergy = await prisma.chargingSession.aggregate({
    where: {
      status: "COMPLETED",
      endTime: { gte: weekStart },
      slot: { stationId: { in: stationIds } },
    },
    _sum: { energyKwh: true },
  });

  // Month
  const month = await prisma.invoice.aggregate({
    where: {
      status: "PAID",
      paidAt: { gte: monthStart },
      session: { slot: { stationId: { in: stationIds } } },
    },
    _sum: { amount: true },
    _count: true,
  });

  const monthEnergy = await prisma.chargingSession.aggregate({
    where: {
      status: "COMPLETED",
      endTime: { gte: monthStart },
      slot: { stationId: { in: stationIds } },
    },
    _sum: { energyKwh: true },
  });

  // By station
  const byStation = await Promise.all(
    stations.map(async (station) => {
      const revenue = await prisma.invoice.aggregate({
        where: {
          status: "PAID",
          paidAt: { gte: monthStart },
          session: { slot: { stationId: station.id } },
        },
        _sum: { amount: true },
        _count: true,
      });

      const energy = await prisma.chargingSession.aggregate({
        where: {
          status: "COMPLETED",
          endTime: { gte: monthStart },
          slot: { stationId: station.id },
        },
        _sum: { energyKwh: true },
      });

      return {
        id: station.id,
        name: station.name,
        revenue: revenue._sum.amount || 0,
        sessions: revenue._count,
        energy: energy._sum.energyKwh || 0,
        uptime: 99.7,
      };
    })
  );

  // Daily (last 7 days)
  const daily = [];
  for (let i = 6; i >= 0; i--) {
    const dayStart = new Date(now);
    dayStart.setDate(dayStart.getDate() - i);
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(dayStart);
    dayEnd.setDate(dayEnd.getDate() + 1);

    const dayRevenue = await prisma.invoice.aggregate({
      where: {
        status: "PAID",
        paidAt: { gte: dayStart, lt: dayEnd },
        session: { slot: { stationId: { in: stationIds } } },
      },
      _sum: { amount: true },
      _count: true,
    });

    daily.push({
      date: dayStart.toISOString(),
      revenue: dayRevenue._sum.amount || 0,
      sessions: dayRevenue._count,
    });
  }

  return NextResponse.json({
    today: {
      revenue: today._sum.amount || 0,
      sessions: today._count,
      energy: todayEnergy._sum.energyKwh || 0,
    },
    week: {
      revenue: week._sum.amount || 0,
      sessions: week._count,
      energy: weekEnergy._sum.energyKwh || 0,
    },
    month: {
      revenue: month._sum.amount || 0,
      sessions: month._count,
      energy: monthEnergy._sum.energyKwh || 0,
    },
    byStation,
    daily,
  });
}
