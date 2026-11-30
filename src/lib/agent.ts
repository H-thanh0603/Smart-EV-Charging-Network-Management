import type { NextRequest } from "next/server";
import { prisma } from "./prisma";
import { getClientIp } from "./rate-limit";
import { createHash } from "crypto";

/** Xác thực x-api-key cho agent layer (/api/v1). Null nếu thiếu/sai/khóa/thiếu scope.
 *  Key tra theo sha256 — DB không chứa plaintext nên leak DB không lộ key dùng được. */
export async function checkApiKey(req: NextRequest, scope = "read") {
  const key = req.headers.get("x-api-key");
  if (!key) return null;
  const keyHash = createHash("sha256").update(key).digest("hex");
  const apiKey = await prisma.apiKey.findUnique({ where: { keyHash } });
  if (!apiKey || !apiKey.active || !apiKey.scopes.includes(scope)) return null;
  // Log "ai gọi": lastUsed + IP trong cùng 1 update — rẻ hơn 1 row AuditLog/call
  await prisma.apiKey.update({
    where: { id: apiKey.id },
    data: { lastUsed: new Date(), lastUsedIp: getClientIp(req) },
  });
  return apiKey;
}

/** Khoảng cách km giữa 2 tọa độ. */
export function haversine(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const num = (v: string | null, def: number) => {
  if (v == null || v === "") return def;
  const n = Number(v);
  return Number.isFinite(n) ? n : NaN;
};

/** Parse + clamp tham số nearby (?lat=&lng=[&radius=][&limit=]). */
export function parseNearby(sp: URLSearchParams) {
  const lat = num(sp.get("lat"), NaN);
  const lng = num(sp.get("lng"), NaN);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180)
    return { error: "Cần lat (-90..90) & lng (-180..180)" };
  const rRaw = num(sp.get("radius"), 10);
  const lRaw = num(sp.get("limit"), 20);
  const radius = Number.isFinite(rRaw) ? Math.min(Math.max(rRaw, 0.1), 100) : 10; // 100m–100km
  const limit = Number.isFinite(lRaw) ? Math.min(Math.max(Math.trunc(lRaw), 1), 50) : 20;
  return { lat, lng, radius, limit };
}
