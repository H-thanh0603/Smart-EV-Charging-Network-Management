import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { parseBody, webhookUpdateSchema } from "@/lib/validation";

export async function PUT(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const user_g = await requireRole(req, ["ADMIN"]);
  if (!user_g.ok) return user_g.response;
  const user = user_g.user;
  // Field whitelist qua zod; KHÔNG cho ghi đè secret/failureCount qua body.
  // Trước đây raw body đổ thẳng vào update VÀ response trả cả secret mỗi lần update.
  const parsed = await parseBody(req, webhookUpdateSchema);
  if (!parsed.ok) return parsed.response;
  const wh = await prisma.webhook.update({ where: { id: params.id }, data: parsed.data });
  const { secret, ...safe } = wh;
  return NextResponse.json(safe);
}

export async function DELETE(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const user_g = await requireRole(req, ["ADMIN"]);
  if (!user_g.ok) return user_g.response;
  const user = user_g.user;
  await prisma.webhook.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
