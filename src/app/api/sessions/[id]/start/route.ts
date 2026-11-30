import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getAuthUser } from '@/lib/auth'
import { ApiError, parseOrThrow, safeRoute, sessionStartSchema } from '@/lib/validation'
import { prepareSessionBilling, placeHold, BillingError } from '@/lib/billing'

function asApiError(e: unknown): never {
  if (e instanceof BillingError) {
    const msg = e.message === 'OUTSTANDING_DEBT'
      ? 'Bạn còn hoá đơn chưa thanh toán — vui lòng thanh toán trước'
      : 'Số dư ví không đủ để bắt đầu sạc — vui lòng nạp thêm'
    throw new ApiError(msg, 402, e.message)
  }
  throw e
}

export const POST = safeRoute(async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const payload = await getAuthUser(req)
  if (!payload) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { reservationId } = await parseOrThrow(req, sessionStartSchema)
  const reservation = await prisma.reservation.findUnique({ where: { id: reservationId }, include: { slot: true } })
  if (!reservation) return NextResponse.json({ error: 'Reservation not found' }, { status: 404 })
  if (reservation.userId !== payload.id) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  // checkin/route.ts đặt CONFIRMED; chấp nhận cả CHECKED_IN (tương thích)
  if (reservation.status !== 'CHECKED_IN' && reservation.status !== 'CONFIRMED') return NextResponse.json({ error: 'Must check-in first' }, { status: 400 })
  const existing = await prisma.chargingSession.findFirst({ where: { reservationId, status: 'ACTIVE' } })
  if (existing) return NextResponse.json(existing)
  const session = await prisma.$transaction(async (tx) => {
    // Claim 1 lần: 2 request start song song chỉ 1 chiếm được slot (chống double session)
    const claimed = await tx.slot.updateMany({
      where: { id: reservation.slotId, status: 'OCCUPIED' },
      data: { status: 'CHARGING' },
    })
    if (claimed.count === 0) throw new ApiError('Slot không khả dụng', 409, 'SLOT_NOT_AVAILABLE')
    const slotRow = await tx.slot.findUnique({ where: { id: reservation.slotId }, select: { stationId: true } })
    if (!slotRow) throw new ApiError('Slot không tồn tại', 404, 'SLOT_NOT_FOUND')
    try {
      const billing = await prepareSessionBilling(tx, payload.id, slotRow.stationId)
      const session = await tx.chargingSession.create({ data: { userId: payload.id, reservationId, slotId: reservation.slotId, status: 'ACTIVE', startTime: new Date(), pricingMultiplier: billing.multiplier } })
      await placeHold(tx, payload.id, session.id, billing.holdAmount)
      return session
    } catch (e) { asApiError(e) }
  })
  return NextResponse.json(session, { status: 201 })
})
