import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { parseOrThrow, safeRoute, reviewUpdateSchema } from "@/lib/validation";

export const PATCH = safeRoute(async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const user_g = await requireRole(req, ["ADMIN"]);
  if (!user_g.ok) return user_g.response;

  const { id } = await params;
  const { verified } = await parseOrThrow(req, reviewUpdateSchema);
  const review = await prisma.review.update({ where: { id }, data: { verified } });
  return NextResponse.json(review);
});

export const DELETE = safeRoute(async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const user_g = await requireRole(req, ["ADMIN"]);
  if (!user_g.ok) return user_g.response;

  const { id } = await params;
  const r = await prisma.review.findUnique({ where: { id } });
  if (!r) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await prisma.review.delete({ where: { id } });
  // Recompute station rating
  const all = await prisma.review.findMany({ where: { stationId: r.stationId } });
  const avg = all.length ? all.reduce((s, x) => s + x.rating, 0) / all.length : 0;
  await prisma.station.update({ where: { id: r.stationId }, data: { rating: avg, reviewCount: all.length } });
  return NextResponse.json({ ok: true });
});
