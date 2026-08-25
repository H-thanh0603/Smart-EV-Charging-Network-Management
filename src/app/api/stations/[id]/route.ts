import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { parseBody, stationSchema } from "@/lib/validation";

export async function GET(_: NextRequest, { params }: { params: { id: string } }) {
  const station = await prisma.station.findUnique({ where: { id: params.id }, include: { slots: true } });
  if (!station) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(station);
}
export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const admin = await requireRole(req, ["ADMIN"]);
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  // Field whitelist qua zod — trước đây raw body đổ thẳng vào update (mass assignment)
  const parsed = await parseBody(req, stationSchema.partial());
  if (!parsed.ok) return parsed.response;
  const data = Object.fromEntries(Object.entries(parsed.data).filter(([, v]) => v !== undefined));
  const station = await prisma.station.update({ where: { id: params.id }, data });
  return NextResponse.json(station);
}
