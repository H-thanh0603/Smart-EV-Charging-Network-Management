import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkApiKey, haversine, parseNearby } from "@/lib/agent";

export const dynamic = "force-dynamic";

/**
 * Agent layer: tìm trạm sạc gần vị trí.
 * GET /api/v1/stations/nearby?lat=&lng=[&radius=km][&limit=][&connector=][&minPower=]
 * Header: x-api-key. Chỉ trả slot TRỐNG phù hợp (agent khỏi lọc tay).
 */
export async function GET(req: NextRequest) {
  const apiKey = await checkApiKey(req);
  if (!apiKey) return NextResponse.json({ error: "Invalid API key" }, { status: 401 });

  const sp = req.nextUrl.searchParams;
  const p = parseNearby(sp);
  if ("error" in p) return NextResponse.json({ error: p.error }, { status: 400 });
  const { lat, lng, radius, limit } = p as { lat: number; lng: number; radius: number; limit: number };
  const connector = sp.get("connector")?.trim() || null;
  const minPower = Number(sp.get("minPower") ?? 0) || 0;

  const dLat = radius / 111.32;
  const dLng = radius / (111.32 * Math.cos((lat * Math.PI) / 180) || 1);

  const stations = await prisma.station.findMany({
    where: {
      status: "ACTIVE",
      lat: { not: null, gte: lat - dLat, lte: lat + dLat },
      lng: { not: null, gte: lng - dLng, lte: lng + dLng },
    },
    select: {
      id: true, name: true, address: true, city: true, district: true,
      lat: true, lng: true, openHours: true, phone: true, rating: true,
      slots: {
        where: {
          status: "AVAILABLE",
          ...(connector ? { connectorType: connector } : {}),
          ...(minPower > 0 ? { powerKw: { gte: minPower } } : {}),
        },
        select: { id: true, slotNumber: true, connectorType: true, powerKw: true },
      },
    },
  });

  const result = stations
    .map((s) => ({ ...s, distanceKm: Math.round(haversine(lat, lng, s.lat!, s.lng!) * 100) / 100 }))
    .filter((s) => s.distanceKm <= radius && s.slots.length > 0)
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, limit);

  return NextResponse.json({ stations: result, count: result.length });
}
