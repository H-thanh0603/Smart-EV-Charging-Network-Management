import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth";
export async function POST(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const user = await getAuthUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const reservation = await prisma.reservation.findUnique({ where: { id: params.id } });
  if (!reservation) return NextResponse.json({ error: "Not found" }, { status: 404 });
  // IDOR: chỉ chủ reservation được check-in
  if (reservation.userId !== user.id && user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  // Chỉ check-in được reservation đang PENDING — chặn un-cancel reservation đã CANCELLED/COMPLETED
  if (reservation.status !== "PENDING") {
    return NextResponse.json({ error: "Đặt chỗ không ở trạng thái chờ check-in" }, { status: 400 });
  }
  const now = new Date();
  const early = new Date(reservation.startTime.getTime() - 15 * 60 * 1000);
  if (now < early) {
    return NextResponse.json({ error: "Chưa tới giờ check-in (mở trước 15 phút)" }, { status: 400 });
  }
  const deadline = new Date(reservation.startTime.getTime() + 15 * 60 * 1000);
  if (now > deadline) {
    await prisma.reservation.updateMany({
      where: { id: params.id, status: "PENDING" },
      data: { status: "CANCELLED" },
    });
    return NextResponse.json({ error: "Quá 15 phút check-in, đặt chỗ đã bị huỷ" }, { status: 400 });
  }
  try {
    const result = await prisma.$transaction(async (tx) => {
      // Claim 1 lần: 2 request check-in song song chỉ 1 tạo được session (chống double session)
      const claimed = await tx.reservation.updateMany({
        where: { id: params.id, status: "PENDING" },
        data: { status: "CONFIRMED" },
      });
      if (claimed.count === 0) throw new Error("ALREADY_CHECKED_IN");
      const session = await tx.chargingSession.create({
        data: { userId: user.id, slotId: reservation.slotId, reservationId: reservation.id, startTime: now, status: "ACTIVE" }
      });
      await tx.slot.update({ where: { id: reservation.slotId }, data: { status: "OCCUPIED" } });
      return session;
    });
    return NextResponse.json({
      reservation: { ...reservation, status: "CONFIRMED" },
      session: result,
    });
  } catch (e: any) {
    if (e?.message === "ALREADY_CHECKED_IN")
      return NextResponse.json({ error: "Đã check-in rồi" }, { status: 400 });
    return NextResponse.json({ error: "Lỗi check-in" }, { status: 500 });
  }
}
