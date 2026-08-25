import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth";
import { parseBody, vehicleSchema } from "@/lib/validation";

export async function GET(req: NextRequest) {
  const u = await getAuthUser(req);
  if (!u) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const vehicles = await prisma.vehicle.findMany({
    where: { userId: u.id },
    include: { fleet: { select: { name: true, code: true, discountRate: true } } },
    orderBy: { createdAt: "desc" }
  });
  return NextResponse.json(vehicles);
}

export async function POST(req: NextRequest) {
  const u = await getAuthUser(req);
  if (!u) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = await parseBody(req, vehicleSchema);
  if (!parsed.ok) return parsed.response;
  const { brand, model, licensePlate, connectorType, batteryKwh, vinNumber } = parsed.data;
  const exists = await prisma.vehicle.findUnique({ where: { licensePlate } });
  if (exists) return NextResponse.json({ error: "Biển số đã tồn tại" }, { status: 400 });

  const user = await prisma.user.findUnique({ where: { id: u.id }, select: { fleetId: true } });
  const v = await prisma.vehicle.create({
    data: {
      userId: u.id, brand, model, licensePlate, connectorType,
      batteryKwh: batteryKwh ?? null,
      vinNumber: vinNumber ?? null,
      fleetId: user?.fleetId
    }
  });
  return NextResponse.json(v);
}
