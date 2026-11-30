import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  verifyRefreshToken,
  signAccessToken,
  signRefreshToken,
  setAuthCookies,
  claimRefreshToken,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

/**
 * POST /api/auth/refresh
 * Exchange a valid refresh token for a new access token + refresh token pair.
 * Implements token rotation with server-side reuse detection.
 */
export async function POST(req: NextRequest) {
  const refreshToken = req.cookies.get("ev_refresh")?.value;

  if (!refreshToken) {
    return NextResponse.json({ error: "No refresh token" }, { status: 401 });
  }

  const claims = verifyRefreshToken(refreshToken);
  if (!claims) {
    return NextResponse.json({ error: "Invalid refresh token" }, { status: 401 });
  }

  // Verify user still exists and tokenVersion matches
  const dbUser = await prisma.user.findUnique({
    where: { id: claims.id },
    select: { id: true, email: true, role: true, tokenVersion: true, deletedAt: true },
  });

  if (!dbUser || dbUser.deletedAt) {
    return NextResponse.json({ error: "User not found" }, { status: 401 });
  }

  if (claims.ver !== dbUser.tokenVersion) {
    // Token revoked (password change / reset)
    return NextResponse.json({ error: "Token revoked" }, { status: 401 });
  }

  // Single-use rotation: token cũ bị khóa nguyên tử trước khi cấp token mới.
  const claimed = await claimRefreshToken(refreshToken);
  if (!claimed) {
    return NextResponse.json({ error: "Refresh token đã được sử dụng" }, { status: 401 });
  }

  // Issue new token pair (rotation)
  const newAccessToken = signAccessToken({
    id: dbUser.id,
    email: dbUser.email,
    role: dbUser.role,
    ver: dbUser.tokenVersion,
  });

  const newRefreshToken = signRefreshToken({
    id: dbUser.id,
    ver: dbUser.tokenVersion,
  });

  const res = NextResponse.json({
    ok: true,
    user: { id: dbUser.id, email: dbUser.email, role: dbUser.role },
  });

  return setAuthCookies(res, newAccessToken, newRefreshToken);
}
