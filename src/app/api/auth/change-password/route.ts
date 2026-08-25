import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth";
import bcrypt from "bcryptjs";

export async function POST(req: NextRequest) {
  const u = await getAuthUser(req);
  if (!u) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { oldPassword, newPassword } = await req.json().catch(() => ({}) as any);
  if (!oldPassword || !newPassword) return NextResponse.json({ error: "Thiếu thông tin" }, { status: 400 });
  if (newPassword.length < 6) return NextResponse.json({ error: "Mật khẩu mới tối thiểu 6 ký tự" }, { status: 400 });

  const user = await prisma.user.findUnique({ where: { id: u.id } });
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  const valid = await bcrypt.compare(oldPassword, user.password);
  if (!valid) return NextResponse.json({ error: "Mật khẩu cũ không đúng" }, { status: 400 });

  const hashed = await bcrypt.hash(newPassword, 10);
  // Đẩy tokenVersion → mọi JWT cũ (kể cả bị đánh cắp) hết hiệu lực ngay
  await prisma.user.update({ where: { id: u.id }, data: { password: hashed, tokenVersion: { increment: 1 } } });

  return NextResponse.json({ success: true });
}
