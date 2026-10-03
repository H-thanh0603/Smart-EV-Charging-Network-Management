import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkApiKey } from "@/lib/agent";
import { calculateDynamicPricing, getOccupancyInfo, vnHour } from "@/lib/pricing";

export const dynamic = "force-dynamic";

/**
 * Agent layer: chi tiết 1 trạm — slot, giá hiện tại, độ đông.
 * GET /api/v1/stations/{id} — Header: x-api-key.
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const apiKey = await checkApiKey(_req);
  if (!apiKey) return NextResponse.json({ error: "Invalid API key" }, { status: 401 });

  const { id } = await params;
  const station = await prisma.station.findUnique({
    where: { id },
    select: {
      id: true, name: true, address: true, city: true, district: true,
      lat: true, lng: true, status: true, openHours: true, phone: true,
      rating: true, brand: true, isPremium: true,
      slots: { select: { id: true, slotNumber: true, connectorType: true, powerKw: true, status: true } },
    },
  });
  if (!station) return NextResponse.json({ error: "Station not found" }, { status: 404 });

  const now = new Date();
  const hour = vnHour(now);
  const tariffs = await prisma.tariff.findMany({ where: { active: true } });
  const current = tariffs.find((t) => hour >= t.startHour && hour < t.endHour);
  const baseRate = current?.ratePerKwh ?? 3210;

  const activeSessions = await prisma.chargingSession.count({
    where: { status: "ACTIVE", slot: { stationId: id } },
  });
  const totalSlots = station.slots.length;

  return NextResponse.json({
    ...station,
    availableSlots: station.slots.filter((s) => s.status === "AVAILABLE").length,
    occupancy: getOccupancyInfo(activeSessions, totalSlots),
    pricing: {
      ...calculateDynamicPricing({
        hour, dayOfWeek: now.getDay(), isHoliday: false,
        activeSessionsAtStation: activeSessions, totalSlotsAtStation: totalSlots,
        baseRatePerKwh: baseRate, isPeak: current?.isPeak ?? false,
      }),
      currency: "VND",
      unit: "kWh",
    },
  });
}
