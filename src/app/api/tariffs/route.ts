import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth";
import { parseBody, tariffSchema } from "@/lib/validation";
import { audit } from "@/lib/audit";
import { getClientIp } from "@/lib/rate-limit";

export async function GET(req: NextRequest) {
  const tariffs = await prisma.tariff.findMany({ orderBy: { startHour: "asc" } });
  return NextResponse.json(tariffs);
}

export async function POST(req: NextRequest) {
  const user = await getAuthUser(req);
  if (!user || user.role !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  // Field whitelist + numeric bounds — trước đây raw body đổ thẳng vào create
  // (giá âm, khung giờ chồng lấn làm hỏng billing)
  const parsed = await parseBody(req, tariffSchema);
  if (!parsed.ok) return parsed.response;
  if (parsed.data.startHour >= parsed.data.endHour)
    return NextResponse.json({ error: "startHour phải nhỏ hơn endHour" }, { status: 400 });
  const tariff = await prisma.tariff.create({ data: parsed.data });
  await audit({ actorId: user.id, role: user.role, action: "CREATE", entity: "Tariff", entityId: tariff.id, detail: `${tariff.name} ${tariff.startHour}-${tariff.endHour}h`, ip: getClientIp(req) });
  return NextResponse.json(tariff);
}
