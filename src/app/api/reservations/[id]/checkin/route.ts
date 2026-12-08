import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth";
import { prepareSessionBilling, placeHold, BillingError } from "@/lib/billing";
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
      // Claim slot đang AVAILABLE -> OCCUPIED (chống chiếm trụ đang bận/bảo trì)
      const slotClaimed = await tx.slot.updateMany({
        where: { id: reservation.slotId, status: "AVAILABLE" },
        data: { status: "OCCUPIED" },
      });
      if (slotClaimed.count === 0) throw new Error("SLOT_NOT_AVAILABLE");
      const slot = await tx.slot.findUnique({ where: { id: reservation.slotId }, select: { stationId: true } });
      if (!slot) throw new Error("SLOT_NOT_FOUND");
      // Luôn tính tiền & giữ cọc của chủ reservation (kể cả khi ADMIN check-in hộ)
      const ownerId = reservation.userId;
      const billing = await prepareSessionBilling(tx, ownerId, slot.stationId);
      const session = await tx.chargingSession.create({
        data: { userId: ownerId, slotId: reservation.slotId, reservationId: reservation.id, startTime: now, status: "ACTIVE", pricingMultiplier: billing.multiplier }
      });
      await placeHold(tx, ownerId, session.id, billing.holdAmount);
      return session;
    });
    return NextResponse.json({
      reservation: { ...reservation, status: "CONFIRMED" },
      session: result,
    });
  } catch (e: unknown) {
    if (e instanceof Error && e.message === "ALREADY_CHECKED_IN")
      return NextResponse.json({ error: "Đã check-in rồi" }, { status: 400 });
    if (e instanceof Error && e.message === "SLOT_NOT_AVAILABLE")
      return NextResponse.json({ error: "Trụ sạc hiện không khả dụng" }, { status: 409 });
    if (e instanceof BillingError && e.message === "INSUFFICIENT_BALANCE")
      return NextResponse.json({ error: "Số dư ví không đủ để bắt đầu sạc — vui lòng nạp thêm" }, { status: 402 });
    if (e instanceof BillingError && e.message === "OUTSTANDING_DEBT")
      return NextResponse.json({ error: "Bạn còn hoá đơn chưa thanh toán — vui lòng thanh toán trước" }, { status: 402 });
    return NextResponse.json({ error: "Lỗi check-in" }, { status: 500 });
  }
}
