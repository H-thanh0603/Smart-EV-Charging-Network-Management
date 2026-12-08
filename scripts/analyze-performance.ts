/**
 * Database Query Performance Analyzer
 *
 * Analyzes common queries and suggests optimizations.
 * Run: npx tsx scripts/analyze-performance.ts
 */

import { prisma } from "../src/lib/prisma";

interface QueryAnalysis {
  query: string;
  duration: number;
  rows: number;
  indexUsed: boolean;
  suggestion?: string;
}

async function analyzeQuery(
  name: string,
  queryFn: () => Promise<unknown[]>
): Promise<QueryAnalysis> {
  const start = performance.now();
  const result = await queryFn();
  const duration = performance.now() - start;

  return {
    query: name,
    duration: Math.round(duration * 100) / 100,
    rows: result.length,
    indexUsed: duration < 100, // Heuristic: < 100ms is good
    suggestion: duration > 500 ? "Consider adding an index" : undefined,
  };
}

async function main() {
  console.log("🔍 Analyzing Query Performance...\n");

  const analyses: QueryAnalysis[] = [];

  // 1. User queries
  analyses.push(
    await analyzeQuery("Find user by email", () =>
      prisma.user.findMany({
        where: { email: "test@vgreen.vn" },
        take: 1,
      })
    )
  );

  analyses.push(
    await analyzeQuery("Find users by role", () =>
      prisma.user.findMany({
        where: { role: "DRIVER" },
        take: 100,
      })
    )
  );

  // 2. Station queries
  analyses.push(
    await analyzeQuery("List active stations", () =>
      prisma.station.findMany({
        where: { status: "ACTIVE" },
        take: 100,
      })
    )
  );

  analyses.push(
    await analyzeQuery("Find stations by operator", () =>
      prisma.station.findMany({
        where: { operatorId: "some-operator-id" },
        take: 50,
      })
    )
  );

  analyses.push(
    await analyzeQuery("Search stations by name", () =>
      prisma.station.findMany({
        where: {
          name: { contains: "TP", mode: "insensitive" },
        },
        take: 20,
      })
    )
  );

  // 3. Session queries
  analyses.push(
    await analyzeQuery("Find driver's sessions", () =>
      prisma.chargingSession.findMany({
        where: { userId: "some-driver-id" },
        orderBy: { startTime: "desc" },
        take: 20,
      })
    )
  );

  analyses.push(
    await analyzeQuery("Find active sessions", () =>
      prisma.chargingSession.findMany({
        where: { status: "ACTIVE" },
        take: 100,
      })
    )
  );

  analyses.push(
    await analyzeQuery("Sessions by station + status", () =>
      prisma.chargingSession.findMany({
        where: {
          slot: { stationId: "some-station-id" },
          status: "COMPLETED",
        },
        take: 50,
      })
    )
  );

  analyses.push(
    await analyzeQuery("Sessions by time range", () =>
      prisma.chargingSession.findMany({
        where: {
          startTime: {
            gte: new Date("2026-01-01"),
            lte: new Date("2026-12-31"),
          },
        },
        take: 1000,
      })
    )
  );

  // 4. Payment queries
  analyses.push(
    await analyzeQuery("Payments by user", () =>
      prisma.payment.findMany({
        where: { userId: "some-user-id" },
        take: 1,
      })
    )
  );

  analyses.push(
    await analyzeQuery("Payments by status", () =>
      prisma.payment.findMany({
        where: { status: "SUCCESS" },
        take: 100,
      })
    )
  );

  // 5. Wallet queries
  analyses.push(
    await analyzeQuery("Wallet transactions", () =>
      prisma.walletTransaction.findMany({
        where: { userId: "some-user-id" },
        orderBy: { createdAt: "desc" },
        take: 20,
      })
    )
  );

  // 6. Notification queries
  analyses.push(
    await analyzeQuery("Unread notifications", () =>
      prisma.notification.findMany({
        where: {
          userId: "some-user-id",
          read: false,
        },
        orderBy: { createdAt: "desc" },
        take: 50,
      })
    )
  );

  // 7. Review queries
  analyses.push(
    await analyzeQuery("Station reviews", () =>
      prisma.review.findMany({
        where: { stationId: "some-station-id" },
        orderBy: { createdAt: "desc" },
        take: 20,
      })
    )
  );

  // 8. Complex joins
  analyses.push(
    await analyzeQuery("Station with slots + sessions", () =>
      prisma.station.findMany({
        where: { id: "some-station-id" },
        include: {
          slots: {
            include: {
              sessions: {
                where: { status: "ACTIVE" },
                take: 10,
              },
            },
          },
        },
        take: 1,
      })
    )
  );

  // Print results
  console.log("Query Performance Results:\n");
  console.log("─".repeat(80));
  console.log(
    "Query".padEnd(45) +
    "Duration".padEnd(12) +
    "Rows".padEnd(10) +
    "Status"
  );
  console.log("─".repeat(80));

  for (const analysis of analyses) {
    const status = analysis.indexUsed ? "✅" : "⚠️";
    const suggestion = analysis.suggestion ? ` → ${analysis.suggestion}` : "";

    console.log(
      `${analysis.query.padEnd(45)}${`${analysis.duration}ms`.padEnd(12)}${`${analysis.rows}`.padEnd(10)}${status}${suggestion}`
    );
  }

  console.log("─".repeat(80));

  // Summary
  const totalDuration = analyses.reduce((sum, a) => sum + a.duration, 0);
  const avgDuration = totalDuration / analyses.length;
  const slowQueries = analyses.filter((a) => !a.indexUsed);

  console.log(`\n📊 Summary:`);
  console.log(`   Total queries: ${analyses.length}`);
  console.log(`   Total duration: ${Math.round(totalDuration)}ms`);
  console.log(`   Average duration: ${Math.round(avgDuration)}ms`);
  console.log(`   Slow queries: ${slowQueries.length}`);

  if (slowQueries.length > 0) {
    console.log(`\n⚠️  Slow queries that may need indexes:`);
    for (const q of slowQueries) {
      console.log(`   - ${q.query} (${q.duration}ms)`);
    }
  }

  // Check if pg_stat_statements is available
  console.log(`\n💡 To enable query statistics, run:`);
  console.log(`   CREATE EXTENSION IF NOT EXISTS pg_stat_statements;`);
  console.log(`   SELECT * FROM pg_stat_statements ORDER BY total_time DESC LIMIT 10;`);

  await prisma.$disconnect();
}

main().catch(console.error);
