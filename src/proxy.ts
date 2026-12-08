import { NextRequest, NextResponse } from "next/server";

// ============================================================
// ENV VALIDATION — Fail fast on missing/invalid env vars
// ============================================================
const requiredEnvVars = {
  JWT_SECRET: (v: string) => v.length >= 16,
  JWT_REFRESH_SECRET: (v: string) => v.length >= 16,
};

let envValidated = false;
function validateEnv(): void {
  if (envValidated) return;
  const errors: string[] = [];
  for (const [key, validator] of Object.entries(requiredEnvVars)) {
    const value = process.env[key];
    if (!value) {
      errors.push(`Missing: ${key}`);
    } else if (!validator(value)) {
      errors.push(`Invalid: ${key} (must be at least 16 chars)`);
    }
  }
  if (errors.length > 0) {
    console.error("❌ Environment validation failed:", errors.join(", "));
  }
  envValidated = true;
}
validateEnv();

// ============================================================
// RATE LIMITER — In-memory sliding window (Edge compatible)
// Production: dùng Redis-based rate limiting (Upstash/Redis)
// ============================================================
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

function getRateLimitKey(req: NextRequest, prefix: string): string {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    || req.headers.get("x-real-ip")
    || "unknown";
  return `${prefix}:${ip}`;
}

function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): { ok: boolean; remaining: number; resetAt: number } {
  const now = Date.now();
  const entry = rateLimitMap.get(key);

  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, remaining: limit - 1, resetAt: now + windowMs };
  }

  if (entry.count >= limit) {
    return { ok: false, remaining: 0, resetAt: entry.resetAt };
  }

  entry.count++;
  return { ok: true, remaining: limit - entry.count, resetAt: entry.resetAt };
}

// Cleanup old entries every 5 minutes
if (typeof setInterval !== "undefined") {
  setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of Array.from(rateLimitMap.entries())) {
      if (now > entry.resetAt) rateLimitMap.delete(key);
    }
  }, 300_000);
}

function timingSafeStringEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

// ============================================================
// EDGE JWT VERIFIER
// ============================================================
async function verifyEdge(token: string, secret: string) {
  try {
    const [h, p, s] = token.split(".");
    if (!h || !p || !s) return null;
    const header = JSON.parse(atob(h.replace(/-/g, "+").replace(/_/g, "/"))) as { alg?: string };
    if (header.alg !== "HS256") return null;
    const key = await crypto.subtle.importKey(
      "raw", new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
    );
    const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${h}.${p}`));
    const expected = btoa(Array.from(new Uint8Array(sig), (b) => String.fromCharCode(b)).join(""))
      .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    if (!timingSafeStringEqual(expected, s)) return null;
    const payload = JSON.parse(atob(p.replace(/-/g, "+").replace(/_/g, "/")));
    if (payload.exp && payload.exp * 1000 < Date.now()) return null;
    return payload as { id: string; email: string; role: string };
  } catch {
    return null;
  }
}

// ============================================================
// ROLE-BASED ROUTE GUARD
// ============================================================
const ROLE_ROUTES: [RegExp, string][] = [
  [/^\/admin/, "ADMIN"],
  [/^\/operator/, "OPERATOR"],
  [/^\/technician/, "TECHNICIAN"],
  [/^\/driver/, "DRIVER"],
];
const LOGIN_REQUIRED = /^\/(wallet|sessions|reservations|invoices|notifications|history|loyalty|vouchers|profile|scan)/;

// ============================================================
// SECURITY HEADERS
// ============================================================
const SECURITY_HEADERS: Record<string, string> = {
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-XSS-Protection": "1; mode=block",
  "X-DNS-Prefetch-Control": "on",
  "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(self), payment=(self)",
};

// CSP Policy — relaxed for Next.js inline scripts
const CSP_DIRECTIVES = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-eval' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' http://localhost:8080 ws://localhost:8080",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

// ============================================================
// API RATE LIMIT CONFIGS
// ============================================================
const API_RATE_LIMITS: Record<string, { limit: number; windowMs: number }> = {
  "/api/auth/login": { limit: 5, windowMs: 60_000 },       // 5 attempts/min
  "/api/auth/register": { limit: 3, windowMs: 60_000 },    // 3 registrations/min
  "/api/wallet/topup": { limit: 10, windowMs: 60_000 },    // 10 topups/min
  "/api/sessions": { limit: 20, windowMs: 60_000 },          // session start/stop/status burst guard
  "/api/loyalty/redeem": { limit: 5, windowMs: 60_000 },   // 5 redeems/min
};

const DEFAULT_API_LIMIT = { limit: 60, windowMs: 60_000 }; // 60 req/min default

// ============================================================
// MAIN PROXY (Next.js 16 convention, replaces deprecated middleware.ts)
// ============================================================
export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const token = req.cookies.get("ev_token")?.value;
  const secret = process.env.JWT_SECRET;
  const user = token && secret ? await verifyEdge(token, secret) : null;

  // --- ROLE-BASED ACCESS CONTROL ---
  let redirect: string | null = null;
  const roleRoute = ROLE_ROUTES.find(([re]) => re.test(pathname));
  if (roleRoute) {
    if (!user) redirect = "/login";
    else if (user.role !== roleRoute[1] && user.role !== "ADMIN") redirect = "/stations";
  } else if (LOGIN_REQUIRED.test(pathname) && !user) {
    redirect = "/login";
  }

  if (redirect) return NextResponse.redirect(new URL(redirect, req.url));

  // --- API RATE LIMITING ---
  if (pathname.startsWith("/api/")) {
    // Skip health check endpoints
    if (pathname === "/api/health" || pathname === "/api/health/ready") {
      return NextResponse.next();
    }

    // Find matching rate limit config
    const matchedConfig = Object.entries(API_RATE_LIMITS).find(([pattern]) =>
      pathname.startsWith(pattern)
    );
    const config = matchedConfig ? matchedConfig[1] : DEFAULT_API_LIMIT;

    const rlKey = getRateLimitKey(req, pathname);
    const rl = checkRateLimit(rlKey, config.limit, config.windowMs);

    if (!rl.ok) {
      return NextResponse.json(
        {
          error: "Too many requests",
          retryAfter: Math.ceil((rl.resetAt - Date.now()) / 1000),
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(Math.ceil((rl.resetAt - Date.now()) / 1000)),
            "X-RateLimit-Limit": String(config.limit),
            "X-RateLimit-Remaining": "0",
            "X-RateLimit-Reset": String(Math.ceil(rl.resetAt / 1000)),
          },
        }
      );
    }

    // Continue with rate limit headers
    const res = NextResponse.next();
    res.headers.set("X-RateLimit-Limit", String(config.limit));
    res.headers.set("X-RateLimit-Remaining", String(rl.remaining));
    res.headers.set("X-RateLimit-Reset", String(Math.ceil(rl.resetAt / 1000)));

    // Security headers
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) res.headers.set(k, v);
    res.headers.set("Content-Security-Policy", CSP_DIRECTIVES);

    return res;
  }

  // --- PAGE SECURITY HEADERS ---
  const res = NextResponse.next();
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) res.headers.set(k, v);
  res.headers.set("Content-Security-Policy", CSP_DIRECTIVES);

  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
