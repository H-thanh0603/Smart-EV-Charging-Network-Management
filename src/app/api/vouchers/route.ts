import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth";
import { parseBody, voucherCreateSchema } from "@/lib/validation";
import { audit } from "@/lib/audit";
import { getClientIp } from "@/lib/rate-limit";

export async function GET(req: NextRequest) {
  const u = await getAuthUser(req);
  if (!u) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (u.role === "ADMIN") {
    const all = await prisma.voucher.findMany({ orderBy: { createdAt: "desc" } });
    return NextResponse.json(all);
  }
  // Customer: only active and valid vouchers
  const now = new Date();
  const vouchers = await prisma.voucher.findMany({
    where: { active: true, validFrom: { lte: now }, validUntil: { gt: now } },
    orderBy: { validUntil: "asc" }
  });
  return NextResponse.json(vouchers);
}

export async function POST(req: NextRequest) {
  const u = await getAuthUser(req);
  if (!u || u.role !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = await parseBody(req, voucherCreateSchema);
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;
  // PERCENT chỉ nhận 1–100%
  if (body.type === "PERCENT" && body.value > 100)
    return NextResponse.json({ error: "Voucher PERCENT tối đa 100%" }, { status: 400 });
  const v = await prisma.voucher.create({
    data: {
      code: body.code,
      name: body.name,
      description: body.description ?? null,
      type: body.type,
      value: body.value,
      minAmount: body.minAmount,
      maxDiscount: body.maxDiscount ?? null,
      usageLimit: body.usageLimit ?? null,
      perUserLimit: body.perUserLimit,
      validFrom: body.validFrom ?? new Date(),
      validUntil: body.validUntil,
      active: body.active ?? true,
    }
  });
  await audit({ actorId: u.id, role: u.role, action: "CREATE", entity: "Voucher", entityId: v.id, detail: v.code, ip: getClientIp(req) });
  return NextResponse.json(v);
}
