import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

function haversine(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371; // km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const num = (v: string | null, def: number) => {
  if (v == null || v === "") return def;
  const n = Number(v);
  return Number.isFinite(n) ? n : NaN;
};

export async function GET(req: NextRequest) {
  const lat = num(req.nextUrl.searchParams.get("lat"), NaN);
  const lng = num(req.nextUrl.searchParams.get("lng"), NaN);
  // Clamp tham số — trước đây radius/limit nhận mọi giá trị (limit=999999…)
  let radius = num(req.nextUrl.searchParams.get("radius"), 10);
  let limit = num(req.nextUrl.searchParams.get("limit"), 20);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180)
    return NextResponse.json({ error: "Cần lat (-90..90) & lng (-180..180)" }, { status: 400 });
  radius = Math.min(Math.max(radius, 0.1), 100); // 100m – 100km
  limit = Math.min(Math.max(Math.trunc(limit), 1), 50);

  // Bounding box lọc trong SQL trước — không load toàn bộ bảng station.
  // dLat: 1° ≈ 111.32km; dLng co lại theo cos(lat).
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
      lat: true, lng: true, brand: true, isPremium: true, openHours: true,
      rating: true, reviewCount: true, thumbnailUrl: true, imageUrl: true,
      slots: { select: { id: true, status: true, connectorType: true, powerKw: true } },
    },
  });

  // Haversine chính xác + sort trên tập đã thu hẹp
  const withDistance = stations
    .map((s) => ({ ...s, distance: haversine(lat, lng, s.lat!, s.lng!) }))
    .filter((s) => s.distance <= radius)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, limit);

  return NextResponse.json(withDistance);
}
