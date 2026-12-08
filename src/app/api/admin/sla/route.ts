import type { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import {
  calculateUptime,
  getSLAStatus,
  calculateMTBF,
  calculateMTTR,
  SLA_TARGETS,
} from "@/lib/sla";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const user_g = await requireRole(req, ["ADMIN"]);
  if (!user_g.ok) return user_g.response;

  const { searchParams } = new URL(req.url);
  const stationId = searchParams.get("stationId");

  // Get stations
  const where: Prisma.StationWhereInput = {};
  if (stationId) where.id = stationId;

  const stations = await prisma.station.findMany({
    where,
    include: { slots: true },
  });

  const results = await Promise.all(
    stations.map(async (station) => {
      // Calculate uptime from slot heartbeats
      const slots = station.slots;
      const now = Date.now();
      let totalMinutes = 0;
      let offlineMinutes = 0;

      for (const slot of slots) {
        if (slot.lastHeartbeat) {
          const lastHB = new Date(slot.lastHeartbeat).getTime();
          const minutesSinceLastHB = (now - lastHB) / 60000;
          totalMinutes += 1440; // 24h in minutes
          if (minutesSinceLastHB > 5) {
            offlineMinutes += Math.min(minutesSinceLastHB, 1440);
          }
        }
      }

      const uptime = slots.length > 0 ? calculateUptime(totalMinutes, offlineMinutes) : 100;
      const uptimeStatus = getSLAStatus("UPTIME", uptime);

      // Get maintenance tickets for MTBF/MTTR
      const tickets = await prisma.maintenanceTicket.findMany({
        where: { stationId: station.id },
        select: { createdAt: true, resolvedAt: true, status: true },
      });

      const failureCount = tickets.length;
      const resolvedTickets = tickets.filter((t) => t.resolvedAt);
      const totalRepairMinutes = resolvedTickets.reduce((sum, t) => {
        const repairTime = (new Date(t.resolvedAt!).getTime() - new Date(t.createdAt).getTime()) / 60000;
        return sum + repairTime;
      }, 0);

      const mtbf = calculateMTBF(1440 * 30, failureCount); // 30 days
      const mttr = calculateMTTR(totalRepairMinutes, resolvedTickets.length);

      // Active sessions
      const activeSessions = await prisma.chargingSession.count({
        where: { status: "ACTIVE", slot: { stationId: station.id } },
      });

      // Revenue today
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      const todayRevenue = await prisma.invoice.aggregate({
        where: {
          status: "PAID",
          paidAt: { gte: todayStart },
          session: { slot: { stationId: station.id } },
        },
        _sum: { amount: true },
        _count: true,
      });

      return {
        stationId: station.id,
        stationName: station.name,
        uptime: { value: uptime, status: uptimeStatus.status },
        mtbf: { value: mtbf, unit: "minutes" },
        mttr: { value: mttr, unit: "minutes" },
        activeSessions,
        totalSlots: slots.length,
        todayRevenue: todayRevenue._sum.amount || 0,
        todaySessions: todayRevenue._count,
        maintenanceOpen: tickets.filter((t) => t.status !== "RESOLVED" && t.status !== "CLOSED").length,
      };
    })
  );

  // Overall stats
  const avgUptime = results.length > 0
    ? results.reduce((s, r) => s + r.uptime.value, 0) / results.length
    : 100;
  const totalActiveSessions = results.reduce((s, r) => s + r.activeSessions, 0);
  const totalTodayRevenue = results.reduce((s, r) => s + r.todayRevenue, 0);
  const totalOpenMaintenance = results.reduce((s, r) => s + r.maintenanceOpen, 0);

  return NextResponse.json({
    overall: {
      avgUptime: Math.round(avgUptime * 10) / 10,
      totalStations: results.length,
      totalActiveSessions,
      totalTodayRevenue,
      totalOpenMaintenance,
      slaTargets: SLA_TARGETS,
    },
    stations: results,
  });
}
