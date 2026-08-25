import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth";
import { parseBody, stationSchema } from "@/lib/validation";
export const dynamic = "force-dynamic";
export async function GET() {
  const stations = await prisma.station.findMany({ include: { slots: { select: { id: true, status: true, connectorType: true, powerKw: true } } } });
  return NextResponse.json(stations);
}
export async function POST(req: NextRequest) {
  const user = await getAuthUser(req);
  if (!user || user.role !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  // Field whitelist qua zod — trùng chức năng với /api/admin/stations nhưng trước đây
  // route này nhận raw body (mass assignment, thiếu check bắt buộc)
  const parsed = await parseBody(req, stationSchema);
  if (!parsed.ok) return parsed.response;
  const d = parsed.data;
  const station = await prisma.station.create({
    data: {
      name: d.name, address: d.address, city: d.city,
      district: d.district ?? null,
      lat: d.lat ?? null,
      lng: d.lng ?? null,
      brand: d.brand || "V-GREEN",
      isPremium: !!d.isPremium,
      openHours: d.openHours || "24/7",
      phone: d.phone ?? null,
      description: d.description ?? null,
      amenities: d.amenities || "",
      imageUrl: d.imageUrl || null,
      thumbnailUrl: d.thumbnailUrl || d.imageUrl || null,
    }
  });
  return NextResponse.json(station);
}
