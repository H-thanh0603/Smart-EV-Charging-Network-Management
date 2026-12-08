import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { cronTick } from "@/lib/cron";
import { getOptionalEnv } from "@/lib/env";

function isAuthorized(req: NextRequest): boolean {
  const secret = getOptionalEnv("CRON_SECRET");
  const provided = req.headers.get("x-cron-secret");
  if (!secret || !provided) return false;
  const a = Buffer.from(secret);
  const b = Buffer.from(provided);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

async function runCron(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const result = await cronTick();
  return NextResponse.json({ ...result, checkedAt: new Date().toISOString() });
}

// Chạy mỗi 1 phút - cancel lịch quá hạn + nhắc nhở reservation 15p và 5p trước
export async function GET(req: NextRequest) {
  return runCron(req);
}

export async function POST(req: NextRequest) {
  return runCron(req);
}
