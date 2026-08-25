import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth";
import { parseBody, webhookCreateSchema } from "@/lib/validation";
import crypto from "crypto";

export async function GET(req: NextRequest) {
  const user = await getAuthUser(req);
  if (!user || user.role !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const list = await prisma.webhook.findMany({ orderBy: { createdAt: "desc" } });
  return NextResponse.json(list.map(({ secret, ...rest }) => rest));
}

export async function POST(req: NextRequest) {
  const user = await getAuthUser(req);
  if (!user || user.role !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  // Field whitelist + bắt buộc https — giảm bề mặt SSRF (deep-guard private-IP ở tầng delivery)
  const parsed = await parseBody(req, webhookCreateSchema);
  if (!parsed.ok) return parsed.response;
  const secret = crypto.randomBytes(24).toString("hex");
  const wh = await prisma.webhook.create({
    data: { name: parsed.data.name, url: parsed.data.url, events: parsed.data.events, secret, active: parsed.data.active ?? true }
  });
  // Secret chỉ trả về đúng 1 lần lúc tạo
  return NextResponse.json(wh);
}
