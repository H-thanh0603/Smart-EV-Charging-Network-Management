import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import {
  signAccessToken,
  signRefreshToken,
  setAuthCookies,
  checkBruteForce,
  recordFailedLogin,
  clearLoginAttempts,
} from "@/lib/auth";
import { parseBody, loginSchema } from "@/lib/validation";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const log = logger.request(req);
  const start = Date.now();

  try {
    const parsed = await parseBody(req, loginSchema);
    if (!parsed.ok) return parsed.response;
    const { email, password } = parsed.data;

    // Brute-force protection
    const bf = checkBruteForce(email);
    if (!bf.allowed) {
      log.warn("Login blocked by brute-force protection", { email });
      return NextResponse.json(
        { error: "Tài khoản tạm thời bị khóa. Thử lại sau.", retryAfter: bf.retryAfter },
        { status: 429 }
      );
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || user.deletedAt) {
      recordFailedLogin(email);
      log.info("Login failed — user not found", { email });
      return NextResponse.json({ error: "Sai email hoặc mật khẩu" }, { status: 401 });
    }

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      recordFailedLogin(email);
      log.info("Login failed — wrong password", { email });
      return NextResponse.json({ error: "Sai email hoặc mật khẩu" }, { status: 401 });
    }

    if (!user.emailVerified) {
      return NextResponse.json({ error: "Vui lòng xác minh email trước khi đăng nhập" }, { status: 403 });
    }

    // Success — clear brute-force counter
    clearLoginAttempts(email);

    // Issue token pair
    const accessToken = signAccessToken({
      id: user.id,
      email: user.email,
      role: user.role,
      ver: user.tokenVersion,
    });

    const refreshToken = signRefreshToken({
      id: user.id,
      ver: user.tokenVersion,
    });

    log.info("Login successful", { userId: user.id, role: user.role, durationMs: Date.now() - start });

    const res = NextResponse.json({
      token: accessToken,
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
    });

    return setAuthCookies(res, accessToken, refreshToken);
  } catch (e: unknown) {
    log.error("Login error", { error: e instanceof Error ? e.message : String(e) });
    return NextResponse.json({ error: "Lỗi server" }, { status: 500 });
  }
}
