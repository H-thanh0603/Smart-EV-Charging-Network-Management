import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { calculateDynamicPricing, getOccupancyInfo, vnHour } from "@/lib/pricing";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: stationId } = await params;

  const station = await prisma.station.findUnique({
    where: { id: stationId },
    include: { slots: true },
  });
  if (!station) {
    return NextResponse.json({ error: "Station not found" }, { status: 404 });
  }

  // Get active sessions at this station
  const activeSessions = await prisma.chargingSession.count({
    where: {
      status: "ACTIVE",
      slot: { stationId },
    },
  });

  const totalSlots = station.slots.length;
  const occupancy = getOccupancyInfo(activeSessions, totalSlots);

  // Get current tariff
  const now = new Date();
  const hour = vnHour(now);
  const tariffs = await prisma.tariff.findMany({ where: { active: true } });
  const currentTariff = tariffs.find((t) => hour >= t.startHour && hour < t.endHour);
  const baseRate = currentTariff?.ratePerKwh || 3210;
  const isPeak = currentTariff?.isPeak || false;

  const pricing = calculateDynamicPricing({
    hour,
    dayOfWeek: now.getDay(),
    isHoliday: false,
    activeSessionsAtStation: activeSessions,
    totalSlotsAtStation: totalSlots,
    baseRatePerKwh: baseRate,
    isPeak,
  });

  return NextResponse.json({
    stationId,
    stationName: station.name,
    currentHour: hour,
    occupancy,
    pricing,
    tariffs: tariffs.map((t) => ({
      name: t.name,
      startHour: t.startHour,
      endHour: t.endHour,
      ratePerKwh: t.ratePerKwh,
      isPeak: t.isPeak,
    })),
  });
}
