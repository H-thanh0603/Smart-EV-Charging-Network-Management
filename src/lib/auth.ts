import jwt from "jsonwebtoken";
import { NextResponse } from "next/server";
import { prisma } from "./prisma";

const SECRET = process.env.JWT_SECRET;

// Fail fast: không cho phép fallback secret cố định (dễ bị giả mạo token).
// Nếu thiếu JWT_SECRET, throw ngay khi ký/verify thay vì âm thầm dùng secret yếu.
function getSecret(): string {
  if (!SECRET || SECRET.length < 16) {
    throw new Error(
      "JWT_SECRET chưa được cấu hình (hoặc quá ngắn). Hãy set JWT_SECRET trong .env (>= 16 ký tự)."
    );
  }
  return SECRET;
}

export type AuthUser = { id: string; email: string; role: string };

export function signToken(payload: { id: string; email: string; role: string; ver: number }) {
  return jwt.sign(payload, getSecret(), { expiresIn: "7d" });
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
 * - Role lấy từ DB → demote/xoá role có hiệu lực NGAY (không phải đợi JWT hết hạn 7 ngày).
 * - Chặn user đã soft-delete.
 * - tokenVersion phải khớp → đổi mật khẩu/reset làm chết mọi token cũ (kể cả bị đánh cắp).
 * Trả null nếu không hợp lệ.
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
  // Token cũ không có ver (phát hành trước khi có revocation) coi như ver 0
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
 * Dùng thống nhất cho mọi route staff/admin.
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
