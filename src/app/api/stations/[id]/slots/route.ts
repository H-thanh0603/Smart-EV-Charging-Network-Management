import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const slots = await prisma.slot.findMany({
    where: { stationId: id },
    select: { id: true, slotNumber: true, status: true, connectorType: true, powerKw: true },
    orderBy: { slotNumber: 'asc' }
  })
  return NextResponse.json(slots)
}
