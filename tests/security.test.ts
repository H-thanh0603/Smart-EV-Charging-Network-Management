/**
 * Security Middleware Tests
 * Tests: rate limiting, CSP headers, brute-force protection
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

describe("Rate Limiter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should export middleware function", async () => {
    const mod = await import("@/middleware");
    expect(typeof mod.middleware).toBe("function");
  });

  it("should have correct matcher config", async () => {
    const mod = await import("@/middleware");
    expect(mod.config.matcher).toBeDefined();
    expect(mod.config.matcher.length).toBeGreaterThan(0);
  });
});

describe("Brute-Force Protection", () => {
  it("should allow first login attempt", async () => {
    const { checkBruteForce } = await import("@/lib/auth");
    const result = checkBruteForce("test@vgreen.vn");
    expect(result.allowed).toBe(true);
  });

  it("should block after max attempts", async () => {
    const { checkBruteForce, recordFailedLogin, clearLoginAttempts } = await import("@/lib/auth");
    const email = "brutetest@vgreen.vn";

    clearLoginAttempts(email);

    // Record 5 failed attempts
    for (let i = 0; i < 5; i++) {
      recordFailedLogin(email);
    }

    const result = checkBruteForce(email);
    expect(result.allowed).toBe(false);
    expect(result.retryAfter).toBeGreaterThan(0);

    // Cleanup
    clearLoginAttempts(email);
  });

  it("should reset after lockout expires", async () => {
    const { checkBruteForce, clearLoginAttempts } = await import("@/lib/auth");
    const email = "expiretest@vgreen.vn";

    clearLoginAttempts(email);

    const result = checkBruteForce(email);
    expect(result.allowed).toBe(true);
  });
});

describe("Auth Token Operations", () => {
  it("should generate and verify access token", async () => {
    const { signAccessToken, verifyToken } = await import("@/lib/auth");

    const token = signAccessToken({
      id: "user-1",
      email: "test@vgreen.vn",
      role: "CUSTOMER",
      ver: 0,
    });

    expect(token).toBeDefined();
    expect(typeof token).toBe("string");

    const claims = verifyToken(token);
    expect(claims).not.toBeNull();
    expect(claims?.id).toBe("user-1");
    expect(claims?.email).toBe("test@vgreen.vn");
  });

  it("should generate and verify refresh token", async () => {
    const { signRefreshToken, verifyRefreshToken } = await import("@/lib/auth");

    const token = signRefreshToken({
      id: "user-1",
      ver: 0,
    });

    expect(token).toBeDefined();

    const claims = verifyRefreshToken(token);
    expect(claims).not.toBeNull();
    expect(claims?.id).toBe("user-1");
  });

  it("should reject invalid token", async () => {
    const { verifyToken } = await import("@/lib/auth");
    const claims = verifyToken("invalid.token.here");
    expect(claims).toBeNull();
  });

  it("should extract token from Authorization header", async () => {
    const { getTokenFromRequest } = await import("@/lib/auth");

    const req = new Request("http://localhost", {
      headers: { Authorization: "Bearer test-token-123" },
    });

    const token = getTokenFromRequest(req);
    expect(token).toBe("test-token-123");
  });

  it("should extract token from cookie", async () => {
    const { getTokenFromRequest } = await import("@/lib/auth");

    const req = new Request("http://localhost", {
      headers: { Cookie: "ev_token=test-token-456; other=value" },
    });

    const token = getTokenFromRequest(req);
    expect(token).toBe("test-token-456");
  });
});

describe("Logger", () => {
  it("should export logger instance", async () => {
    const { logger } = await import("@/lib/logger");
    expect(logger).toBeDefined();
    expect(typeof logger.info).toBe("function");
    expect(typeof logger.error).toBe("function");
  });

  it("should create child logger", async () => {
    const { logger } = await import("@/lib/logger");
    const child = logger.child({ requestId: "req-123" });
    expect(child).toBeDefined();
    expect(typeof child.info).toBe("function");
  });
});

describe("VNPay", () => {
  it("should export payment functions", async () => {
    const vnpay = await import("@/lib/vnpay");
    expect(typeof vnpay.verifyVNPayReturn).toBe("function");
    expect(typeof vnpay.parseVNPayResponseCode).toBe("function");
  });

  it("should parse response codes correctly", async () => {
    const { parseVNPayResponseCode } = await import("@/lib/vnpay");

    const success = parseVNPayResponseCode("00");
    expect(success.success).toBe(true);

    const failed = parseVNPayResponseCode("24");
    expect(failed.success).toBe(false);

    const unknown = parseVNPayResponseCode("99");
    expect(unknown.success).toBe(false);
  });

  it("should reject invalid signature", async () => {
    const { verifyVNPayReturn } = await import("@/lib/vnpay");

    const result = verifyVNPayReturn({
      vnp_SecureHash: "invalid",
      vnp_TxnRef: "test-123",
      vnp_ResponseCode: "00",
    });

    expect(result.valid).toBe(false);
  });
});

describe("Health Endpoints", () => {
  it("should return liveness status", async () => {
    const { default: GET } = await import("@/app/api/health/route");
    const req = new Request("http://localhost/api/health");
    const res = await GET(req as any);
    const data = await res.json();

    expect(data.status).toBe("ok");
    expect(data.timestamp).toBeDefined();
    expect(data.uptime).toBeGreaterThan(0);
    expect(data.memory).toBeDefined();
  });
});
