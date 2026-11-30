import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { parseBody, stationSchema } from "@/lib/validation";

export async function GET(_: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const station = await prisma.station.findUnique({
    where: { id: params.id },
    include: {
      slots: {
        select: { id: true, slotNumber: true, status: true, connectorType: true, powerKw: true },
        orderBy: { slotNumber: "asc" },
      },
    },
  });
  if (!station) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(station);
}
export async function PUT(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const admin_g = await requireRole(req, ["ADMIN"]);
  if (!admin_g.ok) return admin_g.response;
  const admin = admin_g.user;
  // Field whitelist qua zod — trước đây raw body đổ thẳng vào update (mass assignment)
  const parsed = await parseBody(req, stationSchema.partial());
  if (!parsed.ok) return parsed.response;
  const data = Object.fromEntries(Object.entries(parsed.data).filter(([, v]) => v !== undefined));
  const station = await prisma.station.update({ where: { id: params.id }, data });
  return NextResponse.json(station);
}
