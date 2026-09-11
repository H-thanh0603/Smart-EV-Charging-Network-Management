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
    select: { id: true },
  });
  const stationIds = stations.map((s) => s.id);

  const tickets = await prisma.maintenanceTicket.findMany({
    where: { stationId: { in: stationIds } },
    include: {
      station: { select: { name: true } },
      slot: { select: { slotNumber: true } },
      assignedTo: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  const ticketData = tickets.map((t) => ({
    id: t.id,
    title: t.title,
    description: t.description,
    status: t.status,
    priority: t.priority,
    stationName: t.station.name,
    slotNumber: t.slot?.slotNumber,
    assignedTo: t.assignedTo?.name,
    createdAt: t.createdAt,
    resolvedAt: t.resolvedAt,
  }));

  return NextResponse.json({ tickets: ticketData });
}
