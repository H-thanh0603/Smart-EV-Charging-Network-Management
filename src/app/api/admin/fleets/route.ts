import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { getClientIp } from "@/lib/rate-limit";
import { ApiError, parseOrThrow, safeRoute, fleetCreateSchema } from "@/lib/validation";

export async function GET(req: NextRequest) {
  const user_g = await requireRole(req, ["ADMIN"]);
  if (!user_g.ok) return user_g.response;
  const user = user_g.user;

  const fleets = await prisma.fleet.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      _count: { select: { drivers: true, vehicles: true } },
    },
  });
  return NextResponse.json(fleets);
}

export const POST = safeRoute(async (req: NextRequest) => {
  const user_g = await requireRole(req, ["ADMIN"]);
  if (!user_g.ok) return user_g.response;
  const user = user_g.user;

  const { code, contact, phone, email, discountRate, walletShared, active, ...rest } =
    await parseOrThrow(req, fleetCreateSchema);
  // discountRate đã clamp 0-100 ở schema; discountRate âm → hóa đơn/points âm
  try {
    const fleet = await prisma.fleet.create({
      data: {
        ...rest,
        code: code.toUpperCase(),
        contact: contact || null,
        phone: phone || null,
        email: email || null,
        discountRate,
        walletShared: walletShared ?? true,
        active: active ?? true,
      },
    });
    await audit({ actorId: user.id, role: user.role, action: "CREATE", entity: "Fleet", entityId: fleet.id, detail: fleet.code, ip: getClientIp(req) });
    return NextResponse.json(fleet);
  } catch (e: unknown) {
    if (typeof e === "object" && e !== null && "code" in e && (e as { code?: unknown }).code === "P2002") {
      throw new ApiError("Mã fleet đã tồn tại", 409, "UNIQUE");
    }
    throw e;
  }
});
