import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth";
import { parseBody, tariffUpdateSchema } from "@/lib/validation";
import { audit } from "@/lib/audit";
import { getClientIp } from "@/lib/rate-limit";

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getAuthUser(req);
  if (!user || user.role !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  // Field whitelist qua zod — trước đây raw body đổ thẳng vào update (mass assignment)
  const parsed = await parseBody(req, tariffUpdateSchema);
  if (!parsed.ok) return parsed.response;
  const data = parsed.data;
  if (data.startHour !== undefined && data.endHour !== undefined && data.startHour >= data.endHour)
    return NextResponse.json({ error: "startHour phải nhỏ hơn endHour" }, { status: 400 });
  const tariff = await prisma.tariff.update({ where: { id: params.id }, data });
  await audit({ actorId: user.id, role: user.role, action: "UPDATE", entity: "Tariff", entityId: params.id, detail: tariff.name, ip: getClientIp(req) });
  return NextResponse.json(tariff);
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getAuthUser(req);
  if (!user || user.role !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  await prisma.tariff.delete({ where: { id: params.id } });
  await audit({ actorId: user.id, role: user.role, action: "DELETE", entity: "Tariff", entityId: params.id, ip: getClientIp(req) });
  return NextResponse.json({ ok: true });
}
