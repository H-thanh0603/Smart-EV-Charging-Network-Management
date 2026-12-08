import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkApiKey } from "@/lib/agent";
import { ApiError, parseOrThrow, safeRoute } from "@/lib/validation";

/** Bước 2/2: confirm intent → tạo Reservation thật (gắn user của partner). */
export const POST = safeRoute(async (req: NextRequest) => {
  const apiKey = await checkApiKey(req, "write");
  if (!apiKey) return NextResponse.json({ error: "Invalid API key or missing write scope" }, { status: 401 });

  const { intentId, userId } = await parseOrThrow(
    req,
    z.object({ intentId: z.string().min(1, "Thiếu intentId"), userId: z.string().min(1, "Thiếu userId") })
  );

  const intent = await prisma.agentIntent.findFirst({
    where: { id: intentId, apiKeyId: apiKey.id },
  });
  if (!intent) throw new ApiError("Intent không tồn tại", 404, "INTENT_NOT_FOUND");
  if (intent.status === "CONFIRMED" && intent.reservationId) {
    const r = await prisma.reservation.findUnique({
      where: { id: intent.reservationId },
      include: { slot: { include: { station: { select: { name: true } } } } },
    });
    return NextResponse.json({ ...r, intentId: intent.id, alreadyConfirmed: true });
  }
  if (intent.status !== "PENDING") throw new ApiError("Intent đã hết hiệu lực", 410, "INTENT_EXPIRED");
  if (intent.expiresAt < new Date()) {
    await prisma.agentIntent.update({ where: { id: intent.id }, data: { status: "EXPIRED" } });
    throw new ApiError("Intent đã hết hạn 15 phút — propose lại", 410, "INTENT_EXPIRED");
  }
  // Người dùng phải tồn tại (reservation.userId là FK bắt buộc)
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
  if (!user) throw new ApiError("userId không tồn tại", 404, "USER_NOT_FOUND");

  // Tạo reservation trong transaction — cùng guard SLOT_CONFLICT + exclusion constraint như route chính
  try {
    const reservation = await prisma.$transaction(async (tx) => {
      const conflict = await tx.reservation.findFirst({
        where: {
          slotId: intent.slotId,
          status: { in: ["PENDING", "CONFIRMED", "CHECKED_IN"] },
          OR: [
            { startTime: { lte: intent.startTime }, endTime: { gt: intent.startTime } },
            { startTime: { lt: intent.endTime }, endTime: { gte: intent.endTime } },
            { startTime: { gte: intent.startTime }, endTime: { lte: intent.endTime } },
          ],
        },
        select: { id: true },
      });
      if (conflict) throw new ApiError("Slot đã được đặt trong khung giờ này", 409, "SLOT_CONFLICT");
      const r = await tx.reservation.create({
        data: {
          userId, slotId: intent.slotId,
          startTime: intent.startTime, endTime: intent.endTime, status: "PENDING",
        },
        include: { slot: { include: { station: { select: { name: true, address: true } } } } },
      });
      await tx.agentIntent.update({
        where: { id: intent.id },
        data: { status: "CONFIRMED", reservationId: r.id },
      });
      return r;
    });
    return NextResponse.json({ ...reservation, intentId: intent.id }, { status: 201 });
  } catch (e: unknown) {
    if (e instanceof ApiError) throw e;
    const obj = typeof e === "object" && e !== null ? (e as { code?: unknown; meta?: { message?: unknown }; message?: unknown }) : null;
    if (obj?.code === "23P01" || /reservation_no_overlap/.test(String(obj?.meta?.message ?? obj?.message ?? "")))
      throw new ApiError("Slot đã được đặt trong khung giờ này", 409, "SLOT_CONFLICT");
    throw e;
  }
});
