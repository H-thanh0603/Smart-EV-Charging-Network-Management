import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth";
import { parseBody, webhookUpdateSchema } from "@/lib/validation";

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getAuthUser(req);
  if (!user || user.role !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  // Field whitelist qua zod; KHÔNG cho ghi đè secret/failureCount qua body.
  // Trước đây raw body đổ thẳng vào update VÀ response trả cả secret mỗi lần update.
  const parsed = await parseBody(req, webhookUpdateSchema);
  if (!parsed.ok) return parsed.response;
  const wh = await prisma.webhook.update({ where: { id: params.id }, data: parsed.data });
  const { secret, ...safe } = wh;
  return NextResponse.json(safe);
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getAuthUser(req);
  if (!user || user.role !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  await prisma.webhook.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
