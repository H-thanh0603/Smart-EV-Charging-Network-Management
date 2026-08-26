// Phase F: validation helper (parseOrThrow) + centralized error handler (safeRoute)
import { test, describe } from "node:test";
import assert from "node:assert";
import { NextResponse, NextRequest } from "next/server";
import { ApiError, parseOrThrow, safeRoute, redeemSchema } from "../src/lib/validation";

describe("Phase F: request validation + safeRoute", () => {
  test("parseOrThrow: body hợp lệ trả data đã parse", async () => {
    const req = new Request("http://localhost", {
      method: "POST",
      body: JSON.stringify({ points: 200 }),
    });
    const data = await parseOrThrow(req, redeemSchema);
    assert.equal(data.points, 200);
  });

  test("parseOrThrow: body không phải JSON → ApiError 400 INVALID_JSON", async () => {
    const req = new Request("http://localhost", { method: "POST", body: "not json {" });
    await assert.rejects(
      () => parseOrThrow(req, redeemSchema),
      (e: any) => e instanceof ApiError && e.status === 400 && e.code === "INVALID_JSON"
    );
  });

  test("parseOrThrow: trường sai → ApiError 400 VALIDATION", async () => {
    const req = new Request("http://localhost", {
      method: "POST",
      body: JSON.stringify({ points: 50 }), // < 100, không bội 100
    });
    await assert.rejects(
      () => parseOrThrow(req, redeemSchema),
      (e: any) => e instanceof ApiError && e.status === 400 && e.code === "VALIDATION"
    );
  });

  test("safeRoute: ApiError → response 400 JSON giữ code", async () => {
    const route = safeRoute(async () => {
      throw new ApiError("bad input", 400, "X");
    });
    const res = await route(new NextRequest("http://localhost"), {});
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.code, "X");
    assert.equal(body.error, "bad input");
  });

  test("safeRoute: lỗi không mong đợi → 500, không lộ chi tiết", async () => {
    const route = safeRoute(async () => {
      throw new Error("secret DB detail");
    });
    const res = await route(new NextRequest("http://localhost"), {});
    assert.equal(res.status, 500);
    const body = await res.json();
    assert.equal(body.error, "Lỗi máy chủ nội bộ");
    assert.ok(!JSON.stringify(body).includes("secret"));
  });

  test("safeRoute: handler thành công được passthrough", async () => {
    const route = safeRoute(async () => NextResponse.json({ ok: true }));
    const res = await route(new NextRequest("http://localhost"), {});
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.ok, true);
  });
});
