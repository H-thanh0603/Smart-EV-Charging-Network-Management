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

  // By station — 2 query + group JS thay vì 2 query/trạm (N+1)
  const [monthInvoices, monthSessions] = await Promise.all([
    prisma.invoice.findMany({
      where: { status: "PAID", paidAt: { gte: monthStart }, session: { slot: { stationId: { in: stationIds } } } },
      select: { amount: true, session: { select: { slot: { select: { stationId: true } } } } },
    }),
    prisma.chargingSession.findMany({
      where: { status: "COMPLETED", endTime: { gte: monthStart }, slot: { stationId: { in: stationIds } } },
      select: { energyKwh: true, slot: { select: { stationId: true } } },
    }),
  ]);
  const revMap = new Map<string, { revenue: number; sessions: number }>();
  for (const inv of monthInvoices) {
    const sid = inv.session?.slot?.stationId;
    if (!sid) continue;
    const e = revMap.get(sid) ?? { revenue: 0, sessions: 0 };
    e.revenue += inv.amount;
    e.sessions += 1;
    revMap.set(sid, e);
  }
  const energyMap = new Map<string, number>();
  for (const s of monthSessions) {
    const sid = s.slot?.stationId;
    if (!sid) continue;
    energyMap.set(sid, (energyMap.get(sid) ?? 0) + (s.energyKwh ?? 0));
  }
  const byStation = stations.map((station) => ({
    id: station.id,
    name: station.name,
    revenue: revMap.get(station.id)?.revenue ?? 0,
    sessions: revMap.get(station.id)?.sessions ?? 0,
    energy: energyMap.get(station.id) ?? 0,
    uptime: 99.7,
  }));

  // Daily (last 7 days) — 1 query + group JS thay vì 7 aggregate
  const weekAgo = new Date(now);
  weekAgo.setDate(weekAgo.getDate() - 6);
  weekAgo.setHours(0, 0, 0, 0);
  const weekInvoices = await prisma.invoice.findMany({
    where: { status: "PAID", paidAt: { gte: weekAgo }, session: { slot: { stationId: { in: stationIds } } } },
    select: { amount: true, paidAt: true },
  });
  const dailyMap = new Map<string, { revenue: number; sessions: number }>();
  for (const inv of weekInvoices) {
    if (!inv.paidAt) continue;
    const key = inv.paidAt.toISOString().slice(0, 10);
    const e = dailyMap.get(key) ?? { revenue: 0, sessions: 0 };
    e.revenue += inv.amount;
    e.sessions += 1;
    dailyMap.set(key, e);
  }
  const daily = [];
  for (let i = 6; i >= 0; i--) {
    const dayStart = new Date(now);
    dayStart.setDate(dayStart.getDate() - i);
    dayStart.setHours(0, 0, 0, 0);
    const key = dayStart.toISOString().slice(0, 10);
    daily.push({ date: dayStart.toISOString(), revenue: dailyMap.get(key)?.revenue ?? 0, sessions: dailyMap.get(key)?.sessions ?? 0 });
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
