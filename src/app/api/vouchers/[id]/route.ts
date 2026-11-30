import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { parseBody, voucherUpdateSchema } from "@/lib/validation";
import { audit } from "@/lib/audit";
import { getClientIp } from "@/lib/rate-limit";

export async function PUT(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const u_g = await requireRole(req, ["ADMIN"]);
  if (!u_g.ok) return u_g.response;
  const u = u_g.user;
  // Field whitelist qua zod — trước đây raw body đổ thẳng vào update (mass assignment:
  // admin request lỗi/tự ý có thể ghi đè usedCount, perUserLimit, relation…)
  const parsed = await parseBody(req, voucherUpdateSchema);
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;
  if (body.type === "PERCENT" && body.value !== undefined && body.value > 100)
    return NextResponse.json({ error: "Voucher PERCENT tối đa 100%" }, { status: 400 });
  if (body.validFrom && body.validUntil && body.validUntil <= body.validFrom)
    return NextResponse.json({ error: "validUntil phải sau validFrom" }, { status: 400 });
  const v = await prisma.voucher.update({ where: { id: params.id }, data: body });
  await audit({ actorId: u.id, role: u.role, action: "UPDATE", entity: "Voucher", entityId: params.id, detail: v.code, ip: getClientIp(req) });
  return NextResponse.json(v);
}

export async function DELETE(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const u_g = await requireRole(req, ["ADMIN"]);
  if (!u_g.ok) return u_g.response;
  const u = u_g.user;
  await prisma.voucher.delete({ where: { id: params.id } });
  await audit({ actorId: u.id, role: u.role, action: "DELETE", entity: "Voucher", entityId: params.id, ip: getClientIp(req) });
  return NextResponse.json({ success: true });
}
