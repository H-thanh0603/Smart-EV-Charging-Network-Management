import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { z } from "zod";
import { parseBody } from "@/lib/validation";
import { audit } from "@/lib/audit";
import { getClientIp } from "@/lib/rate-limit";

const fleetUpdateSchema = z
  .object({
    name: z.string().trim().min(1).max(200),
    contact: z.string().trim().max(200).nullable(),
    phone: z.string().trim().max(20).nullable(),
    email: z.string().trim().email().max(200).nullable(),
    discountRate: z.number().min(0).max(100),
    walletShared: z.boolean(),
    active: z.boolean(),
  })
  .partial();

export async function PATCH(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const user_g = await requireRole(req, ["ADMIN"]);
  if (!user_g.ok) return user_g.response;
  const user = user_g.user;

  // Field whitelist qua zod — trước đây copy thủ công nhưng không validate type
  const parsed = await parseBody(req, fleetUpdateSchema);
  if (!parsed.ok) return parsed.response;
  const fleet = await prisma.fleet.update({ where: { id: params.id }, data: parsed.data });
  await audit({ actorId: user.id, role: user.role, action: "UPDATE", entity: "Fleet", entityId: params.id, detail: fleet.code, ip: getClientIp(req) });
  return NextResponse.json(fleet);
}

export async function DELETE(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const user_g = await requireRole(req, ["ADMIN"]);
  if (!user_g.ok) return user_g.response;
  const user = user_g.user;

  // Detach drivers and vehicles before delete
  await prisma.user.updateMany({ where: { fleetId: params.id }, data: { fleetId: null } });
  await prisma.vehicle.updateMany({ where: { fleetId: params.id }, data: { fleetId: null } });
  await prisma.fleet.delete({ where: { id: params.id } });
  await audit({ actorId: user.id, role: user.role, action: "DELETE", entity: "Fleet", entityId: params.id, ip: getClientIp(req) });
  return NextResponse.json({ ok: true });
}
