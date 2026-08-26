import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth";
import bcrypt from "bcryptjs";
import { parseOrThrow, safeRoute, changePasswordSchema } from "@/lib/validation";

export const POST = safeRoute(async (req: NextRequest) => {
  const u = await getAuthUser(req);
  if (!u) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { oldPassword, newPassword } = await parseOrThrow(req, changePasswordSchema);

  const user = await prisma.user.findUnique({ where: { id: u.id } });
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  const valid = await bcrypt.compare(oldPassword, user.password);
  if (!valid) return NextResponse.json({ error: "Mật khẩu cũ không đúng" }, { status: 400 });

  const hashed = await bcrypt.hash(newPassword, 10);
  // Đẩy tokenVersion → mọi JWT cũ (kể cả bị đánh cắp) hết hiệu lực ngay
  await prisma.user.update({ where: { id: u.id }, data: { password: hashed, tokenVersion: { increment: 1 } } });

  return NextResponse.json({ success: true });
});
