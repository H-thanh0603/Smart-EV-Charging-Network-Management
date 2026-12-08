import { SessionStatus, type Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const user_g = await requireRole(req, ["OPERATOR", "ADMIN"]);
  if (!user_g.ok) return user_g.response;
  const user = user_g.user;

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status") || "ACTIVE";

  // Get operator's station IDs
  const stations = await prisma.station.findMany({
    where: user.role === "ADMIN" ? {} : { operatorId: user.id },
    select: { id: true },
  });
  const stationIds = stations.map((s) => s.id);

  const where: Prisma.ChargingSessionWhereInput = {
    slot: { stationId: { in: stationIds } },
  };
  if (status !== "ALL" && status in SessionStatus) {
    where.status = status as SessionStatus;
  }

  const sessions = await prisma.chargingSession.findMany({
    where,
    include: {
      slot: { include: { station: true } },
      user: { select: { name: true } },
      invoice: { select: { amount: true } },
    },
    orderBy: { startTime: "desc" },
    take: 100,
  });

  const sessionData = sessions.map((s) => {
    const durationMs = s.endTime
      ? new Date(s.endTime).getTime() - new Date(s.startTime).getTime()
      : Date.now() - new Date(s.startTime).getTime();
    const durationMin = Math.round(durationMs / 60000);

    return {
      id: s.id,
      stationName: s.slot.station.name,
      slotNumber: s.slot.slotNumber,
      userName: s.user.name,
      status: s.status,
      startTime: s.startTime,
      endTime: s.endTime,
      energyKwh: s.energyKwh || 0,
      amount: s.invoice?.amount || 0,
      durationMin,
    };
  });

  return NextResponse.json({ sessions: sessionData });
}
