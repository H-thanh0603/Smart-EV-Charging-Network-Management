import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth";
import { parseBody, profileUpdateSchema } from "@/lib/validation";

export async function GET(req: NextRequest) {
  const u = await getAuthUser(req);
  if (!u) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = await prisma.user.findUnique({
    where: { id: u.id },
    select: { id: true, email: true, name: true, phone: true, avatar: true, role: true, loyaltyPoints: true, loyaltyTier: true, emailVerified: true, createdAt: true }
  });
  return NextResponse.json(user);
}

export async function PUT(req: NextRequest) {
  const u = await getAuthUser(req);
  if (!u) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  // Field whitelist qua zod — trước đây raw body (avatar có thể là object nhiều MB) đổ thẳng vào update
  const parsed = await parseBody(req, profileUpdateSchema);
  if (!parsed.ok) return parsed.response;
  const { name, phone, avatar } = parsed.data;
  const updated = await prisma.user.update({
    where: { id: u.id },
    data: {
      ...(name !== undefined && { name }),
      ...(phone !== undefined && { phone }),
      ...(avatar !== undefined && { avatar: avatar || null }),
    },
    select: { id: true, email: true, name: true, phone: true, avatar: true, role: true }
  });
  return NextResponse.json(updated);
}
