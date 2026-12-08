import jwt from "jsonwebtoken";
import crypto from "crypto";
import { NextResponse } from "next/server";
import type { UserRole } from "@prisma/client";
import { prisma } from "./prisma";
import { logger } from "./logger";
import { redis } from "./redis";

// Fail fast: không cho phép fallback secret cố định (dễ bị giả mạo token).
// Đọc lazy mỗi lần gọi để test/env override không bị lệ thuộc thứ tự import.
function getSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error(
      "JWT_SECRET chưa được cấu hình (hoặc quá ngắn). Hãy set JWT_SECRET trong .env (>= 16 ký tự)."
    );
  }
  return secret;
}

function getRefreshSecret(): string {
  const secret = process.env.JWT_REFRESH_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("JWT_REFRESH_SECRET chưa được cấu hình.");
  }
  return secret;
}

export type AuthUser = { id: string; email: string; role: UserRole };

// ============================================================
// ACCESS TOKEN (short-lived: 15 minutes)
// ============================================================
export function signAccessToken(payload: { id: string; email: string; role: UserRole | string; ver: number }) {
  return jwt.sign(payload, getSecret(), { expiresIn: "15m" });
}

// ============================================================
// REFRESH TOKEN (long-lived: 7 days)
// ============================================================
export function signRefreshToken(payload: { id: string; ver: number }) {
  // jti bắt buộc để mỗi refresh token là duy nhất; nếu không hai lần rotate trong
  // cùng một giây có thể tạo ra cùng một JWT và bị reuse-protection chặn nhầm.
  return jwt.sign({ ...payload, jti: crypto.randomUUID() }, getRefreshSecret(), { expiresIn: "7d" });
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


// ============================================================
// REFRESH TOKEN REUSE PROTECTION
// Mỗi refresh token chỉ được đổi 1 lần. Khi rotate/logout, hash token được
// đưa vào Redis tới hết hạn; SET NX làm cho 2 request song song không cùng
// rotate thành công. Redis lỗi thì fallback in-memory (tốt hơn trạng thái trước,
// nhưng multi-instance vẫn phụ thuộc Redis khả dụng).
// ============================================================
const memoryUsedRefreshTokens = new Map<string, number>();

function refreshTokenKey(token: string): string {
  return `auth:refresh-used:${crypto.createHash("sha256").update(token).digest("hex")}`;
}

export async function claimRefreshToken(token: string): Promise<boolean> {
  const decoded = jwt.decode(token) as { exp?: number } | null;
  const ttlSeconds = decoded?.exp ? decoded.exp - Math.floor(Date.now() / 1000) : 0;
  if (!decoded?.exp || ttlSeconds <= 0) return false;
  const key = refreshTokenKey(token);
  try {
    const result = await redis.set(key, "1", "EX", ttlSeconds, "NX");
    return result === "OK";
  } catch {
    const now = Date.now();
    for (const [k, exp] of memoryUsedRefreshTokens) {
      if (exp <= now) memoryUsedRefreshTokens.delete(k);
    }
    if (memoryUsedRefreshTokens.has(key)) return false;
    memoryUsedRefreshTokens.set(key, now + ttlSeconds * 1000);
    return true;
  }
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
export async function requireRole(req: Request, roles: readonly UserRole[]): Promise<RoleGuardResult> {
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

  // path /api/auth (không phải /api/auth/refresh): logout cũng cần đọc được
  // cookie này để revoke — nếu không refresh token không bao giờ bị vô hiệu khi logout.
  res.cookies.set("ev_refresh", refreshToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/api/auth",
    maxAge: 7 * 24 * 60 * 60, // 7 days
  });

  return res;
}

export function clearAuthCookies(res: NextResponse) {
  // Cookie path phải khớp đúng path lúc set, nếu không browser giữ refresh token lại.
  res.cookies.set("ev_token", "", { path: "/", maxAge: 0 });
  res.cookies.set("ev_refresh", "", { path: "/api/auth", maxAge: 0 });
  return res;
}
