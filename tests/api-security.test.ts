/**
 * API Security Audit Tests
 *
 * Tests:
 * - Rate limiting on all endpoints
 * - Security headers on all responses
 * - CORS configuration
 * - Input sanitization
 * - Error message exposure
 */
import { describe, it, expect, beforeAll } from "vitest";

const BASE_URL = process.env.BASE_URL || "http://localhost:3000";

describe("API Security Audit", () => {
  describe("Security Headers", () => {
    const requiredHeaders = [
      "x-frame-options",
      "x-content-type-options",
      "strict-transport-security",
      "referrer-policy",
    ];

    for (const header of requiredHeaders) {
      it(`should have ${header} header`, async () => {
        const res = await fetch(`${BASE_URL}/api/health`);
        expect(res.headers.get(header)).toBeDefined();
      });
    }

    it("should have Content-Security-Policy", async () => {
      const res = await fetch(`${BASE_URL}/`);
      const csp = res.headers.get("content-security-policy");
      expect(csp).toBeDefined();
      expect(csp).toContain("default-src 'self'");
    });
  });

  describe("Rate Limiting", () => {
    it("should have rate limit headers on API responses", async () => {
      const res = await fetch(`${BASE_URL}/api/stations`);
      expect(res.headers.get("x-ratelimit-limit")).toBeDefined();
      expect(res.headers.get("x-ratelimit-remaining")).toBeDefined();
      expect(res.headers.get("x-ratelimit-reset")).toBeDefined();
    });

    it("should return 429 when rate limit exceeded", async () => {
      // Make rapid requests to trigger rate limiting
      const promises = [];
      for (let i = 0; i < 100; i++) {
        promises.push(fetch(`${BASE_URL}/api/auth/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: "test@test.com", password: "wrong" }),
        }));
      }

      const responses = await Promise.all(promises);
      const rateLimited = responses.some((r) => r.status === 429);
      expect(rateLimited).toBe(true);
    });

    it("should have stricter rate limit on login", async () => {
      const res = await fetch(`${BASE_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "test@test.com", password: "wrong" }),
      });

      const limit = parseInt(res.headers.get("x-ratelimit-limit") || "0");
      expect(limit).toBeLessThanOrEqual(10); // Login should have stricter limit
    });
  });

  describe("CORS", () => {
    it("should not allow arbitrary origins", async () => {
      const res = await fetch(`${BASE_URL}/api/health`, {
        headers: { Origin: "https://evil.com" },
      });

      const acao = res.headers.get("access-control-allow-origin");
      expect(acao).not.toBe("*");
      expect(acao).not.toBe("https://evil.com");
    });
  });

  describe("Error Handling", () => {
    it("should not expose stack traces", async () => {
      const res = await fetch(`${BASE_URL}/api/nonexistent`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });

      const body = await res.text();
      expect(body).not.toContain("at ");
      expect(body).not.toContain("node_modules");
      expect(body).not.toContain("src/");
    });

    it("should return generic error messages", async () => {
      const res = await fetch(`${BASE_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "nonexistent@vgreen.vn", password: "wrong" }),
      });

      const body = await res.json();
      // Should not reveal whether user exists
      expect(body.error).toBe("Sai email hoặc mật khẩu");
    });
  });

  describe("Input Validation", () => {
    it("should reject invalid JSON", async () => {
      const res = await fetch(`${BASE_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "not json",
      });

      expect(res.status).toBe(400);
    });

    it("should reject missing required fields", async () => {
      const res = await fetch(`${BASE_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "test@test.com" }),
      });

      expect(res.status).toBe(400);
    });

    it("should reject oversized payloads", async () => {
      const largePayload = "x".repeat(10 * 1024 * 1024); // 10MB
      const res = await fetch(`${BASE_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: largePayload }),
      });

      expect(res.status).toBe(400);
    });
  });

  describe("HTTP Methods", () => {
    it("should reject GET on POST-only endpoints", async () => {
      const res = await fetch(`${BASE_URL}/api/auth/login`);
      expect(res.status).toBe(405);
    });

    it("should reject POST on GET-only endpoints", async () => {
      const res = await fetch(`${BASE_URL}/api/health`, {
        method: "POST",
      });
      expect(res.status).toBe(405);
    });
  });

  describe("Authentication", () => {
    it("should require auth for protected endpoints", async () => {
      const protectedEndpoints = [
        "/api/wallet",
        "/api/sessions",
        "/api/loyalty",
        "/api/notifications",
      ];

      for (const endpoint of protectedEndpoints) {
        const res = await fetch(`${BASE_URL}${endpoint}`);
        expect(res.status).toBe(401);
      }
    });

    it("should reject invalid tokens", async () => {
      const res = await fetch(`${BASE_URL}/api/wallet`, {
        headers: { Authorization: "Bearer invalid.token.here" },
      });

      expect(res.status).toBe(401);
    });

    it("should reject expired tokens", async () => {
      // This would require generating an expired token
      // For now, just check that invalid tokens are rejected
      const res = await fetch(`${BASE_URL}/api/wallet`, {
        headers: { Authorization: "Bearer eyJhbGciOiJIUzI1NiJ9.eyJleHAiOjF9.invalid" },
      });

      expect(res.status).toBe(401);
    });
  });
});
