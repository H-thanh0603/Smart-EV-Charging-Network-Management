import { NextResponse } from "next/server";
import { getOptionalEnv } from "@/lib/env";

export const dynamic = "force-dynamic";

/**
 * GET /api/health
 * Liveness probe — is the process alive?
 * Used by Docker, Kubernetes, load balancers.
 */
export async function GET() {
  return NextResponse.json({
    status: "ok",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: {
      rss: Math.round(process.memoryUsage().rss / 1024 / 1024) + "MB",
      heapUsed: Math.round(process.memoryUsage().heapUsed / 1024 / 1024) + "MB",
    },
    env: getOptionalEnv("NODE_ENV", "development"),
  });
}
