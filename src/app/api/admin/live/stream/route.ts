import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

/**
 * SSE endpoint for realtime admin dashboard.
 * Streams: active sessions, charge point status, revenue, alerts.
 *
 * Client: EventSource("/api/admin/live/stream")
 * Events: session, chargepoint, revenue, alert, heartbeat
 */
export async function GET(req: NextRequest) {
  const user = await getAuthUser(req);
  if (!user || user.role !== "ADMIN") {
    return new Response("Unauthorized", { status: 401 });
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      // Send initial state
      const send = (event: string, data: unknown) => {
        try {
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        } catch { /* client disconnected */ }
      };

      // Heartbeat every 15s
      const heartbeat = setInterval(() => send("heartbeat", { ts: Date.now() }), 15000);

      // Poll data every 5s
      const poll = async () => {
        try {
          // Active sessions
          const sessions = await prisma.chargingSession.findMany({
            where: { status: "ACTIVE" },
            include: {
              slot: { include: { station: true } },
              user: { select: { name: true, email: true } },
            },
            take: 50,
          });

          send("session", {
            count: sessions.length,
            sessions: sessions.map((s) => ({
              id: s.id,
              station: s.slot.station.name,
              slot: s.slot.slotNumber,
              user: s.user.name,
              startTime: s.startTime,
              energyKwh: s.energyKwh || 0,
              powerKw: s.slot.powerKw,
            })),
          });

          // Charge point status (from slot heartbeats)
          const slots = await prisma.slot.findMany({
            select: {
              id: true,
              slotNumber: true,
              status: true,
              lastHeartbeat: true,
              lastError: true,
              station: { select: { name: true } },
            },
            orderBy: { lastHeartbeat: "desc" },
            take: 100,
          });

          const chargePoints = slots.map((s) => ({
            id: s.id,
            station: s.station.name,
            slot: s.slotNumber,
            status: s.status,
            lastHeartbeat: s.lastHeartbeat,
            error: s.lastError,
            online: s.lastHeartbeat
              ? Date.now() - new Date(s.lastHeartbeat).getTime() < 5 * 60 * 1000
              : false,
          }));

          send("chargepoint", {
            total: chargePoints.length,
            online: chargePoints.filter((c) => c.online).length,
            offline: chargePoints.filter((c) => !c.online).length,
            faulted: chargePoints.filter((c) => c.status === "MAINTENANCE").length,
            items: chargePoints.slice(0, 30),
          });

          // Revenue today
          const todayStart = new Date();
          todayStart.setHours(0, 0, 0, 0);
          const revenue = await prisma.invoice.aggregate({
            where: { status: "PAID", paidAt: { gte: todayStart } },
            _sum: { amount: true },
            _count: true,
          });

          send("revenue", {
            today: revenue._sum.amount || 0,
            sessions: revenue._count,
            timestamp: new Date().toISOString(),
          });

          // Alerts (faulted slots, maintenance tickets)
          const alerts = await prisma.maintenanceTicket.findMany({
            where: { status: { in: ["OPEN", "IN_PROGRESS"] } },
            include: { station: { select: { name: true } } },
            orderBy: { createdAt: "desc" },
            take: 10,
          });

          send("alert", {
            count: alerts.length,
            items: alerts.map((a) => ({
              id: a.id,
              station: a.station.name,
              title: a.title,
              priority: a.priority,
              status: a.status,
              createdAt: a.createdAt,
            })),
          });
        } catch (e: unknown) {
          send("error", { message: e instanceof Error ? e.message : String(e) });
        }
      };

      // Initial poll
      poll();

      // Periodic poll
      const interval = setInterval(poll, 5000);

      // Cleanup on disconnect
      req.signal.addEventListener("abort", () => {
        clearInterval(heartbeat);
        clearInterval(interval);
        try { controller.close(); } catch { /* already closed */ }
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
