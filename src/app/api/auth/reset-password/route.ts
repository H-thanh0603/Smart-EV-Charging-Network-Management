import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { parseOrThrow, safeRoute, resetPasswordSchema } from "@/lib/validation";

export const POST = safeRoute(async (req: NextRequest) => {
  const { token, password } = await parseOrThrow(req, resetPasswordSchema);

  // DB lưu sha256(token) — lookup bằng hash (forgot-password ghi hash)
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const user = await prisma.user.findFirst({
    where: { resetToken: tokenHash, resetTokenExp: { gt: new Date() } }
  });
  if (!user) return NextResponse.json({ error: "Token không hợp lệ hoặc đã hết hạn" }, { status: 400 });

  const hashed = await bcrypt.hash(password, 10);
  // Đẩy tokenVersion → mọi JWT cũ hết hiệu lực ngay sau khi reset mật khẩu
  await prisma.user.update({
    where: { id: user.id },
    data: { password: hashed, resetToken: null, resetTokenExp: null, tokenVersion: { increment: 1 } }
  });

  return NextResponse.json({ success: true });
});
