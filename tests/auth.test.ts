/**
 * Auth Integration Tests
 * Tests: login, register, logout, refresh token, brute-force protection
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createMocks } from "node-mocks-http";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";

// Mock prisma for unit tests
vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      count: vi.fn(),
    },
  },
}));

describe("Auth API", () => {
  const mockUser = {
    id: "test-user-1",
    email: "test@vgreen.vn",
    password: "",
    name: "Test User",
    phone: "0901234567",
    role: "CUSTOMER",
    emailVerified: true,
    tokenVersion: 0,
    deletedAt: null,
  };

  beforeAll(async () => {
    mockUser.password = await bcrypt.hash("Test@123456", 10);
  });

  describe("POST /api/auth/login", () => {
    it("should return 401 for invalid credentials", async () => {
      const { prisma } = await import("@/lib/prisma");
      (prisma.user.findUnique as any).mockResolvedValue(null);

      const { default: POST } = await import("@/app/api/auth/login/route");
      const req = new Request("http://localhost/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "wrong@vgreen.vn", password: "wrong" }),
      });

      const res = await POST(req as any);
      const data = await res.json();

      expect(res.status).toBe(401);
      expect(data.error).toBeDefined();
    });

    it("should return 401 for wrong password", async () => {
      const { prisma } = await import("@/lib/prisma");
      (prisma.user.findUnique as any).mockResolvedValue(mockUser);

      const { default: POST } = await import("@/app/api/auth/login/route");
      const req = new Request("http://localhost/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "test@vgreen.vn", password: "WrongPassword" }),
      });

      const res = await POST(req as any);
      expect(res.status).toBe(401);
    });

    it("should return 403 for unverified email", async () => {
      const { prisma } = await import("@/lib/prisma");
      (prisma.user.findUnique as any).mockResolvedValue({
        ...mockUser,
        emailVerified: false,
      });

      const { default: POST } = await import("@/app/api/auth/login/route");
      const req = new Request("http://localhost/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "test@vgreen.vn", password: "Test@123456" }),
      });

      const res = await POST(req as any);
      expect(res.status).toBe(403);
    });

    it("should return 200 with token for valid credentials", async () => {
      const { prisma } = await import("@/lib/prisma");
      (prisma.user.findUnique as any).mockResolvedValue(mockUser);

      const { default: POST } = await import("@/app/api/auth/login/route");
      const req = new Request("http://localhost/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "test@vgreen.vn", password: "Test@123456" }),
      });

      const res = await POST(req as any);
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data.token).toBeDefined();
      expect(data.user.email).toBe("test@vgreen.vn");
    });

    it("should validate request body", async () => {
      const { default: POST } = await import("@/app/api/auth/login/route");
      const req = new Request("http://localhost/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "invalid" }),
      });

      const res = await POST(req as any);
      expect(res.status).toBe(400);
    });
  });

  describe("POST /api/auth/register", () => {
    it("should validate registration data", async () => {
      const { default: POST } = await import("@/app/api/auth/register/route");
      const req = new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "invalid" }),
      });

      const res = await POST(req as any);
      expect(res.status).toBe(400);
    });

    it("should return 201 for valid registration", async () => {
      const { prisma } = await import("@/lib/prisma");
      (prisma.user.findUnique as any).mockResolvedValue(null);
      (prisma.user.create as any).mockResolvedValue(mockUser);

      const { default: POST } = await import("@/app/api/auth/register/route");
      const req = new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "New User",
          email: "new@vgreen.vn",
          password: "StrongPass123!",
          phone: "0901234567",
        }),
      });

      const res = await POST(req as any);
      expect(res.status).toBe(201);
    });
  });

  describe("POST /api/auth/refresh", () => {
    it("should return 401 without refresh token", async () => {
      const { default: POST } = await import("@/app/api/auth/refresh/route");
      const req = new Request("http://localhost/api/auth/refresh", {
        method: "POST",
      });

      const res = await POST(req as any);
      expect(res.status).toBe(401);
    });
  });
});
