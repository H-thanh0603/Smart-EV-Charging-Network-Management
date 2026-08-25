import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getAuthUser } from '@/lib/auth'
import { parseBody, slotCreateSchema } from '@/lib/validation'

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const stationId = searchParams.get('stationId')
  const slots = await prisma.slot.findMany({
    where: stationId ? { stationId } : {},
    include: { station: { select: { name: true } } },
    orderBy: { slotNumber: 'asc' }
  })
  return NextResponse.json(slots)
}

export async function POST(req: NextRequest) {
  const payload = await getAuthUser(req)
  if (!payload || !['ADMIN'].includes(payload.role)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  // Field whitelist + FK check — trước đây raw body đổ thẳng vào create (FK sai → 500)
  const parsed = await parseBody(req, slotCreateSchema)
  if (!parsed.ok) return parsed.response
  const station = await prisma.station.findUnique({ where: { id: parsed.data.stationId }, select: { id: true } })
  if (!station) return NextResponse.json({ error: 'Trạm không tồn tại' }, { status: 400 })
  const slot = await prisma.slot.create({ data: parsed.data })
  return NextResponse.json(slot, { status: 201 })
}
