import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth";
import { parseBody, recurringReservationSchema } from "@/lib/validation";

// Trần số reservation tạo trong 1 request — chống DB-flooding DoS
const MAX_GENERATED = 200;
const MAX_SPAN_DAYS = 90;

export async function GET(req: NextRequest) {
  const user = await getAuthUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const list = await prisma.recurringReservation.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" }
  });
  return NextResponse.json(list);
}

export async function POST(req: NextRequest) {
  const user = await getAuthUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Zod: daysOfWeek phải là "0,1,2", giờ 0–23 với endHour > startHour, date hợp lệ
  const parsed = await parseBody(req, recurringReservationSchema);
  if (!parsed.ok) return parsed.response;
  const { slotId, daysOfWeek, startHour, endHour, startDate } = parsed.data;

  const slot = await prisma.slot.findUnique({ where: { id: slotId }, select: { id: true, status: true } });
  if (!slot) return NextResponse.json({ error: "Slot không tồn tại" }, { status: 400 });

  const start = startDate < new Date() ? new Date() : startDate;
  let end = parsed.data.endDate ?? new Date(Date.now() + 28 * 86400000);
  if (end <= start) return NextResponse.json({ error: "endDate phải sau startDate" }, { status: 400 });
  const spanDays = Math.ceil((end.getTime() - start.getTime()) / 86400000);
  if (spanDays > MAX_SPAN_DAYS) {
    end = new Date(start.getTime() + MAX_SPAN_DAYS * 86400000);
  }

  const recurring = await prisma.recurringReservation.create({
    data: {
      userId: user.id, slotId, daysOfWeek,
      startHour, endHour,
      startDate: start,
      endDate: parsed.data.endDate ?? null,
      active: true
    }
  });

  // Auto-create reservations cho các ngày khớp daysOfWeek
  const days = daysOfWeek.split(",").map(Number);
  const created: string[] = [];
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    if (created.length >= MAX_GENERATED) break;
    if (days.includes(d.getDay())) {
      const resStart = new Date(d); resStart.setHours(startHour, 0, 0, 0);
      const resEnd = new Date(d); resEnd.setHours(endHour, 0, 0, 0);
      // Thêm CHECKED_IN vào tập trạng thái chặn — nhất quán với /api/reservations
      const conflict = await prisma.reservation.findFirst({
        where: { slotId, status: { in: ["PENDING", "CONFIRMED", "CHECKED_IN"] },
          OR: [
            { startTime: { lte: resStart }, endTime: { gt: resStart } },
            { startTime: { lt: resEnd }, endTime: { gte: resEnd } }
          ]
        }
      });
      if (!conflict) {
        try {
          await prisma.reservation.create({
            data: { userId: user.id, slotId, startTime: resStart, endTime: resEnd, status: "PENDING", recurringId: recurring.id }
          });
          created.push(resStart.toISOString());
        } catch (e: unknown) {
          // Exclusion constraint reservation_no_overlap bắt race khi ai đó vừa đặt
          // mất khung giờ giữa lúc check và create → bỏ qua ngày này
          const code = typeof e === "object" && e !== null && "code" in e ? (e as { code?: unknown }).code : undefined;
          const msg = e instanceof Error ? e.message : String(e);
          if (!(code === "23P01" || /exclusion constraint/i.test(msg))) throw e;
        }
      }
    }
  }

  return NextResponse.json({ ...recurring, generatedCount: created.length });
}
