import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkApiKey } from "@/lib/agent";
import { ApiError, parseOrThrow, safeRoute, reservationSchema } from "@/lib/validation";
import { calculateDynamicPricing } from "@/lib/pricing";
import crypto from "crypto";

/** Bước 1/2 (WebMCP consequential action): propose — trả giá + estimate, CHƯA đặt. */
export const POST = safeRoute(async (req: NextRequest) => {
  const apiKey = await checkApiKey(req, "write");
  if (!apiKey) return NextResponse.json({ error: "Invalid API key or missing write scope" }, { status: 401 });

  const { slotId, startTime, endTime, energyKwh } = await parseOrThrow(
    req,
    reservationSchema.extend({ energyKwh: z.coerce.number().positive().max(500).optional() })
  );

  const slot = await prisma.slot.findUnique({
    where: { id: slotId },
    include: { station: { select: { id: true, name: true, address: true, slots: { select: { id: true } } } } },
  });
  if (!slot) throw new ApiError("Slot không tồn tại", 404, "SLOT_NOT_FOUND");

  // Trùng giờ? — cùng logic route /api/reservations (tái dùng điều kiện, không nhân logic đặt)
  const conflict = await prisma.reservation.findFirst({
    where: {
      slotId,
      status: { in: ["PENDING", "CONFIRMED", "CHECKED_IN"] },
      OR: [
        { startTime: { lte: startTime }, endTime: { gt: startTime } },
        { startTime: { lt: endTime }, endTime: { gte: endTime } },
        { startTime: { gte: startTime }, endTime: { lte: endTime } },
      ],
    },
    select: { id: true },
  });
  if (conflict) throw new ApiError("Slot đã được đặt trong khung giờ này", 409, "SLOT_CONFLICT");

  const now = new Date();
  const tariffs = await prisma.tariff.findMany({ where: { active: true } });
  const hour = now.getHours();
  const current = tariffs.find((t) => hour >= t.startHour && hour < t.endHour);
  const baseRate = current?.ratePerKwh ?? 3210;
  const activeSessions = await prisma.chargingSession.count({
    where: { status: "ACTIVE", slot: { stationId: slot.station.id } },
  });
  const pricing = calculateDynamicPricing({
    hour, dayOfWeek: now.getDay(), isHoliday: false,
    activeSessionsAtStation: activeSessions,
    totalSlotsAtStation: slot.station.slots.length,
    baseRatePerKwh: baseRate, isPeak: current?.isPeak ?? false,
  });

  const idempotencyKey = req.headers.get("x-idempotency-key")?.trim() || crypto.randomUUID();
  const intent = await prisma.agentIntent.upsert({
    where: { apiKeyId_idempotencyKey: { apiKeyId: apiKey.id, idempotencyKey } },
    update: {}, // retry cùng key → trả intent cũ, không tạo mới (idempotent)
    create: {
      apiKeyId: apiKey.id, slotId, startTime, endTime,
      energyKwh: energyKwh ?? null, pricePerKwh: pricing.finalRate,
      idempotencyKey, expiresAt: new Date(Date.now() + 15 * 60 * 1000), // chốt trong 15p
    },
  });

  return NextResponse.json({
    intentId: intent.id,
    confirmBy: intent.expiresAt,
    station: { id: slot.station.id, name: slot.station.name, address: slot.station.address },
    slot: { id: slot.id, slotNumber: slot.slotNumber, connectorType: slot.connectorType, powerKw: slot.powerKw },
    startTime, endTime,
    pricePerKwh: pricing.finalRate,
    priceReason: pricing.reason,
    estimateVnd: energyKwh ? Math.round(energyKwh * pricing.finalRate) : null,
    next: "POST /api/v1/reservations/confirm { intentId }",
  }, { status: 201 });
});
