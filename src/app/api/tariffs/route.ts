import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { parseBody, tariffSchema } from "@/lib/validation";
import { invalidateTariffCache } from "@/lib/session";
import { audit } from "@/lib/audit";
import { getClientIp } from "@/lib/rate-limit";

export async function GET(req: NextRequest) {
  const tariffs = await prisma.tariff.findMany({ orderBy: { startHour: "asc" } });
  return NextResponse.json(tariffs);
}

export async function POST(req: NextRequest) {
  const user_g = await requireRole(req, ["ADMIN"]);
  if (!user_g.ok) return user_g.response;
  const user = user_g.user;
  // Field whitelist + numeric bounds — trước đây raw body đổ thẳng vào create
  // (giá âm, khung giờ chồng lấn làm hỏng billing)
  const parsed = await parseBody(req, tariffSchema);
  if (!parsed.ok) return parsed.response;
  if (parsed.data.startHour >= parsed.data.endHour)
    return NextResponse.json({ error: "startHour phải nhỏ hơn endHour" }, { status: 400 });
  const tariff = await prisma.tariff.create({ data: parsed.data });
  invalidateTariffCache();
  await audit({ actorId: user.id, role: user.role, action: "CREATE", entity: "Tariff", entityId: tariff.id, detail: `${tariff.name} ${tariff.startHour}-${tariff.endHour}h`, ip: getClientIp(req) });
  return NextResponse.json(tariff);
}
