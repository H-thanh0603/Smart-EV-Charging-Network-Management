import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { parseBody, tariffUpdateSchema } from "@/lib/validation";
import { invalidateTariffCache } from "@/lib/session";
import { audit } from "@/lib/audit";
import { getClientIp } from "@/lib/rate-limit";

export async function PUT(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const user_g = await requireRole(req, ["ADMIN"]);
  if (!user_g.ok) return user_g.response;
  const user = user_g.user;
  // Field whitelist qua zod — trước đây raw body đổ thẳng vào update (mass assignment)
  const parsed = await parseBody(req, tariffUpdateSchema);
  if (!parsed.ok) return parsed.response;
  const data = parsed.data;
  if (data.startHour !== undefined && data.endHour !== undefined && data.startHour >= data.endHour)
    return NextResponse.json({ error: "startHour phải nhỏ hơn endHour" }, { status: 400 });
  const tariff = await prisma.tariff.update({ where: { id: params.id }, data });
  invalidateTariffCache();
  await audit({ actorId: user.id, role: user.role, action: "UPDATE", entity: "Tariff", entityId: params.id, detail: tariff.name, ip: getClientIp(req) });
  return NextResponse.json(tariff);
}

export async function DELETE(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const user_g = await requireRole(req, ["ADMIN"]);
  if (!user_g.ok) return user_g.response;
  const user = user_g.user;
  await prisma.tariff.delete({ where: { id: params.id } });
  invalidateTariffCache();
  await audit({ actorId: user.id, role: user.role, action: "DELETE", entity: "Tariff", entityId: params.id, ip: getClientIp(req) });
  return NextResponse.json({ ok: true });
}
