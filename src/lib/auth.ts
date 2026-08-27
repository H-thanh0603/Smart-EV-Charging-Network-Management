import jwt from "jsonwebtoken";
import { NextResponse } from "next/server";
import { prisma } from "./prisma";
import { logger } from "./logger";

const SECRET = process.env.JWT_SECRET;
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || SECRET;

// Fail fast: không cho phép fallback secret cố định (dễ bị giả mạo token).
function getSecret(): string {
  if (!SECRET || SECRET.length < 16) {
    throw new Error(
      "JWT_SECRET chưa được cấu hình (hoặc quá ngắn). Hãy set JWT_SECRET trong .env (>= 16 ký tự)."
    );
  }
  return SECRET;
}

function getRefreshSecret(): string {
  if (!REFRESH_SECRET || REFRESH_SECRET.length < 16) {
    throw new Error("JWT_REFRESH_SECRET chưa được cấu hình.");
  }
  return REFRESH_SECRET;
}

export type AuthUser = { id: string; email: string; role: string };

// ============================================================
// ACCESS TOKEN (short-lived: 15 minutes)
// ============================================================
export function signAccessToken(payload: { id: string; email: string; role: string; ver: number }) {
  return jwt.sign(payload, getSecret(), { expiresIn: "15m" });
}

// ============================================================
// REFRESH TOKEN (long-lived: 7 days)
// ============================================================
export function signRefreshToken(payload: { id: string; ver: number }) {
  return jwt.sign(payload, getRefreshSecret(), { expiresIn: "7d" });
}

export function verifyRefreshToken(token: string): { id: string; ver: number } | null {
  try {
    return jwt.verify(token, getRefreshSecret()) as { id: string; ver: number };
  } catch {
    return null;
  }
}

// Legacy: keep for backward compat
export function signToken(payload: { id: string; email: string; role: string; ver: number }) {
  return signAccessToken(payload);
}

type TokenClaims = { id: string; email: string; role: string; ver?: number };

export function verifyToken(token: string): TokenClaims | null {
  try {
    return jwt.verify(token, getSecret()) as TokenClaims;
  } catch {
    return null;
  }
}

export function getTokenFromRequest(req: Request) {
  const auth = req.headers.get("authorization");
  if (auth?.startsWith("Bearer ")) return auth.slice(7);
  const cookie = req.headers.get("cookie");
  if (cookie) {
    const match = cookie.match(/(?:^|;\s*)ev_token=([^;]+)/);
    if (match) return match[1];
  }
  return null;
}

/**
 * Xác thực request: verify JWT + đối chiếu DB (1 query/request).
 * - Role lấy từ DB → demote/xoá role có hiệu lực NGAY.
 * - Chặn user đã soft-delete.
 * - tokenVersion phải khớp → đổi mật khẩu/reset làm chết mọi token cũ.
 */
export async function getAuthUser(req: Request): Promise<AuthUser | null> {
  const token = getTokenFromRequest(req);
  const claims = token ? verifyToken(token) : null;
  if (!claims) return null;
  const dbUser = await prisma.user.findUnique({
    where: { id: claims.id },
    select: { id: true, email: true, role: true, deletedAt: true, tokenVersion: true },
  });
  if (!dbUser || dbUser.deletedAt) return null;
  if ((claims.ver ?? 0) !== dbUser.tokenVersion) return null;
  return { id: dbUser.id, email: dbUser.email, role: dbUser.role };
}

export type RoleGuardResult =
  | { ok: true; user: AuthUser }
  | { ok: false; response: NextResponse };

/**
 * Gate theo role với HTTP semantics đúng:
 * - Không token / token hỏng / token revoked / user đã xoá → 401 Unauthorized
 * - Đã xác thực nhưng sai role → 403 Forbidden
 */
export async function requireRole(req: Request, roles: string[]): Promise<RoleGuardResult> {
  const user = await getAuthUser(req);
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }
  if (!roles.includes(user.role)) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    };
  }
  return { ok: true, user };
}

// ============================================================
// BRUTE-FORCE PROTECTION — In-memory (Edge-compatible)
// Production: use Redis or Upstash Rate Limit
// ============================================================
const loginAttempts = new Map<string, { count: number; lockedUntil: number }>();
const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes

export function checkBruteForce(email: string): { allowed: boolean; retryAfter?: number } {
  const key = email.toLowerCase();
  const entry = loginAttempts.get(key);

  if (!entry) return { allowed: true };

  // Lockout expired — reset
  if (Date.now() > entry.lockedUntil) {
    loginAttempts.delete(key);
    return { allowed: true };
  }

  // Still locked
  const retryAfter = Math.ceil((entry.lockedUntil - Date.now()) / 1000);
  logger.warn("Brute-force lockout active", { email: key, retryAfter });
  return { allowed: false, retryAfter };
}

export function recordFailedLogin(email: string): void {
  const key = email.toLowerCase();
  const entry = loginAttempts.get(key);

  if (!entry) {
    loginAttempts.set(key, { count: 1, lockedUntil: 0 });
    return;
  }

  entry.count++;

  if (entry.count >= MAX_ATTEMPTS) {
    entry.lockedUntil = Date.now() + LOCKOUT_MS;
    logger.warn("Account locked due to brute-force", { email: key, attempts: entry.count });
  }
}

export function clearLoginAttempts(email: string): void {
  loginAttempts.delete(email.toLowerCase());
}

// ============================================================
// TOKEN COOKIE HELPERS
// ============================================================
export function setAuthCookies(res: NextResponse, accessToken: string, refreshToken: string) {
  const isProd = process.env.NODE_ENV === "production";

  res.cookies.set("ev_token", accessToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    maxAge: 15 * 60, // 15 minutes
  });

  res.cookies.set("ev_refresh", refreshToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/api/auth/refresh",
    maxAge: 7 * 24 * 60 * 60, // 7 days
  });

  return res;
}

export function clearAuthCookies(res: NextResponse) {
  res.cookies.delete("ev_token");
  res.cookies.delete("ev_refresh");
  return res;
}
