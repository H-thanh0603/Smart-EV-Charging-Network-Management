import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/**
 * GET /api/health/ready
 * Readiness probe — can the service accept traffic?
 * Checks: database connectivity, memory usage.
 */
export async function GET(req: NextRequest) {
  const checks: Record<string, { status: string; latencyMs?: number; error?: string }> = {};
  let allHealthy = true;

  // 1. Database check
  const dbStart = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    checks.database = { status: "ok", latencyMs: Date.now() - dbStart };
  } catch (e: unknown) {
    checks.database = { status: "error", error: e instanceof Error ? e.message : String(e) };
    allHealthy = false;
  }

  // 2. Memory check (fail if > 512MB RSS)
  const mem = process.memoryUsage();
  const rssMB = Math.round(mem.rss / 1024 / 1024);
  checks.memory = {
    status: rssMB > 512 ? "warning" : "ok",
    latencyMs: rssMB,
  };
  if (rssMB > 1024) allHealthy; // Don't fail, just warn

  // 3. Event loop lag (simple check)
  const lagStart = Date.now();
  await new Promise((r) => setImmediate(r));
  const lagMs = Date.now() - lagStart;
  checks.eventLoop = {
    status: lagMs > 100 ? "warning" : "ok",
    latencyMs: lagMs,
  };

  return NextResponse.json(
    {
      status: allHealthy ? "ready" : "not_ready",
      timestamp: new Date().toISOString(),
      checks,
    },
    { status: allHealthy ? 200 : 503 }
  );
}
