import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getAuthUser } from '@/lib/auth'
import { parseBody, slotUpdateSchema, slotUpdateAdminSchema } from '@/lib/validation'

export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const slot = await prisma.slot.findUnique({ where: { id }, include: { station: true } })
  if (!slot) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json(slot)
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const payload = await getAuthUser(req)
  if (!payload || !['ADMIN', 'MANAGER', 'TECHNICIAN'].includes(payload.role)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const { id } = await params
  // Field whitelist qua zod. TECHNICIAN/MANAGER chỉ được sửa trạng thái vận hành —
  // trước đây raw body cho phép đụng qrCode/stationId/powerKw (giả mạo định danh trụ + billing).
  if (payload.role === 'ADMIN') {
    const parsed = await parseBody(req, slotUpdateAdminSchema)
    if (!parsed.ok) return parsed.response
    const slot = await prisma.slot.update({ where: { id }, data: parsed.data })
    return NextResponse.json(slot)
  }
  const parsed = await parseBody(req, slotUpdateSchema)
  if (!parsed.ok) return parsed.response
  const slot = await prisma.slot.update({ where: { id }, data: parsed.data })
  return NextResponse.json(slot)
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const payload = await getAuthUser(req)
  if (!payload || payload.role !== 'ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const { id } = await params
  await prisma.slot.delete({ where: { id } })
  return NextResponse.json({ success: true })
}
