import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth";
import { parseBody, apiKeyCreateSchema } from "@/lib/validation";
import crypto from "crypto";

export async function GET(req: NextRequest) {
  const user = await getAuthUser(req);
  if (!user || user.role !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const keys = await prisma.apiKey.findMany({ orderBy: { createdAt: "desc" } });
  // Không lộ key trong listing; chỉ trả khi vừa tạo
  return NextResponse.json(keys.map(({ key, ...rest }) => rest));
}

export async function POST(req: NextRequest) {
  const user = await getAuthUser(req);
  if (!user || user.role !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const parsed = await parseBody(req, apiKeyCreateSchema);
  if (!parsed.ok) return parsed.response;
  const { name, partnerId } = parsed.data;
  const key = "evk_" + crypto.randomBytes(24).toString("hex");
  const apiKey = await prisma.apiKey.create({ data: { name, key, partnerId: partnerId || null, active: true } });
  // Key chỉ trả về đúng 1 lần lúc tạo
  return NextResponse.json(apiKey);
}
