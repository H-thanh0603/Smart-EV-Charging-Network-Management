import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth";

export async function GET(req: NextRequest, props: { params: Promise<{ code: string }> }) {
  const params = await props.params;
  const user = await getAuthUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const slot = await prisma.slot.findFirst({
    where: { OR: [{ qrCode: params.code }, { id: params.code }] },
    include: { station: true }
  });
  if (!slot) return NextResponse.json({ error: "Không tìm thấy trụ" }, { status: 404 });
  return NextResponse.json(slot);
}
