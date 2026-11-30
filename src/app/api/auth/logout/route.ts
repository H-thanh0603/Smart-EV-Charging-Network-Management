import { NextRequest, NextResponse } from "next/server";
import { clearAuthCookies, claimRefreshToken } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const refreshToken = req.cookies.get("ev_refresh")?.value;
  if (refreshToken) {
    // Vô hiệu refresh token hiện tại để logout thật sự kết thúc phiên.
    await claimRefreshToken(refreshToken).catch(() => false);
  }
  const response = NextResponse.json({ success: true });
  return clearAuthCookies(response);
}
