import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { parseBody, apiKeyCreateSchema } from "@/lib/validation";
import crypto from "crypto";

export async function GET(req: NextRequest) {
  const user_g = await requireRole(req, ["ADMIN"]);
  if (!user_g.ok) return user_g.response;
  const user = user_g.user;
  const keys = await prisma.apiKey.findMany({ orderBy: { createdAt: "desc" } });
  // Không lộ key trong listing; chỉ trả khi vừa tạo
  return NextResponse.json(keys.map(({ key, ...rest }) => rest));
}

export async function POST(req: NextRequest) {
  const user_g = await requireRole(req, ["ADMIN"]);
  if (!user_g.ok) return user_g.response;
  const user = user_g.user;
  const parsed = await parseBody(req, apiKeyCreateSchema);
  if (!parsed.ok) return parsed.response;
  const { name, partnerId, scopes } = parsed.data;
  const key = "evk_" + crypto.randomBytes(24).toString("hex");
  // DB chỉ lưu sha256 + prefix hiển thị — plaintext key không bao giờ nằm trong DB.
  const keyHash = crypto.createHash("sha256").update(key).digest("hex");
  const apiKey = await prisma.apiKey.create({
    data: { name, key: key.slice(0, 12), keyHash, partnerId: partnerId || null, scopes: scopes ?? ["read"], active: true },
  });
  // Key chỉ trả về đúng 1 lần lúc tạo (ghép vào response, không đọc từ DB)
  return NextResponse.json({ ...apiKey, key });
}
