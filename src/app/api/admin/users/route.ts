import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { getClientIp } from "@/lib/rate-limit";
import bcrypt from "bcryptjs";
import { parseBody, adminUserCreateSchema, adminUserUpdateSchema } from "@/lib/validation";

async function checkAdmin(req: NextRequest) {
  const u = await getAuthUser(req);
  if (!u || u.role !== "ADMIN") return null;
  return u;
}

export async function GET(req: NextRequest) {
  const u = await checkAdmin(req);
  if (!u) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const users = await prisma.user.findMany({
    where: { deletedAt: null },
    orderBy: { createdAt: "desc" },
    select: { id: true, email: true, name: true, phone: true, role: true, fleetId: true, createdAt: true },
  });
  return NextResponse.json(users);
}

export async function POST(req: NextRequest) {
  const u = await checkAdmin(req);
  if (!u) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = await parseBody(req, adminUserCreateSchema);
  if (!parsed.ok) return parsed.response;
  const { email, password, name, phone, role, fleetId } = parsed.data;

  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists && !exists.deletedAt) return NextResponse.json({ error: "Email đã tồn tại" }, { status: 400 });

  const hash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: { email, password: hash, name, phone: phone || null, role: role || "CUSTOMER", fleetId: fleetId || null }
  });
  await audit({ actorId: u.id, role: u.role, action: "CREATE", entity: "User", entityId: user.id, detail: email, ip: getClientIp(req) });
  return NextResponse.json({ id: user.id, email: user.email, name: user.name, role: user.role });
}

export async function PUT(req: NextRequest) {
  const u = await checkAdmin(req);
  if (!u) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = await parseBody(req, adminUserUpdateSchema);
  if (!parsed.ok) return parsed.response;
  const { id, name, phone, role, fleetId, password } = parsed.data;

  const data: any = {};
  if (name !== undefined) data.name = name;
  if (phone !== undefined) data.phone = phone;
  if (role !== undefined) data.role = role;
  if (fleetId !== undefined) data.fleetId = fleetId || null;
  if (password) {
    data.password = await bcrypt.hash(password, 10);
    // Admin đặt lại mật khẩu → kill mọi token cũ của user
    data.tokenVersion = { increment: 1 };
  }

  const user = await prisma.user.update({ where: { id }, data });
  await audit({ actorId: u.id, role: u.role, action: "UPDATE", entity: "User", entityId: id, detail: `${user.email} role=${role ?? "giữ nguyên"}`, ip: getClientIp(req) });
  return NextResponse.json({ id: user.id, email: user.email, name: user.name, role: user.role });
}

export async function DELETE(req: NextRequest) {
  const u = await checkAdmin(req);
  if (!u) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Thiếu id" }, { status: 400 });
  if (id === u.id) return NextResponse.json({ error: "Không thể xoá chính mình" }, { status: 400 });

  // Soft delete + đẩy tokenVersion: token cũ chết ngay cả khi getAuthUser chưa kịp check deletedAt
  await prisma.user.update({ where: { id }, data: { deletedAt: new Date(), tokenVersion: { increment: 1 } } });
  await audit({ actorId: u.id, role: u.role, action: "DELETE", entity: "User", entityId: id, detail: "soft delete", ip: getClientIp(req) });
  return NextResponse.json({ ok: true });
}
