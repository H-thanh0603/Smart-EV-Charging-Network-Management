/**
 * OCPP 1.6 J Central System (CSMS) — Production-ready server.
 *
 * Tách ra từ scripts/ocpp-server.ts, modular:
 * - ConnectionManager: track connections, rate limit
 * - State Machine: OCPP-compliant connector states
 * - Offline Buffer: persist messages when CSMS down
 * - Handlers: all OCPP 1.6 J messages including remote control
 *
 * Chạy:  npm run ocpp:server
 * Health: curl http://localhost:9221/health
 */
import { WebSocketServer, WebSocket } from "ws";
import { createServer } from "http";
import { createServer as createHttpsServer } from "https";
import { existsSync, readFileSync } from "fs";
import { prisma } from "../lib/prisma";
import { logger } from "../lib/logger";
import { ConnectionManager, ConnectionEntry } from "./connection-manager";
import { handleOcppCall, recoverTransactions, getActiveTransactionCount } from "./handlers";
import { bufferMessage, flushBuffer, rebufferMessage, getBufferStats, persistBuffer } from "./offline-buffer";
import { isChargePointStale } from "./state-machine";

if (existsSync(".env")) process.loadEnvFile(".env");

const PORT = Number(process.env.OCPP_PORT || 9220);
const HEALTH_PORT = Number(process.env.OCPP_HEALTH_PORT || 9221);
const SECRET = process.env.OCPP_SECRET;

if (!SECRET) throw new Error("OCPP_SECRET chưa cấu hình trong .env");

// TLS/mTLS
function tlsOptions() {
  const cert = process.env.OCPP_TLS_SERVER_CERT;
  const key = process.env.OCPP_TLS_SERVER_KEY;
  const ca = process.env.OCPP_TLS_CLIENT_CA;
  if (!cert || !key) return undefined;
  if (!existsSync(cert) || !existsSync(key) || (ca && !existsSync(ca))) {
    throw new Error("OCPP_TLS_* path không tồn tại");
  }
  return {
    cert: readFileSync(cert),
    key: readFileSync(key),
    ca: ca ? readFileSync(ca) : undefined,
    requestCert: !!ca,
  };
}

type OcppCall = [2, string, string, Record<string, unknown> | undefined];

const manager = new ConnectionManager();

function log(cpId: string, ...args: unknown[]) {
  logger.info({ cp: cpId, msg: args.map(String).join(" ") });
}

function sendResult(ws: WebSocket, uniqueId: string, payload: Record<string, unknown>) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify([3, uniqueId, payload]));
  }
}

function sendError(ws: WebSocket, uniqueId: string, code: string, desc: string) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify([4, uniqueId, code, desc, {}]));
  }
}

async function main() {
  // Recover active transactions from DB
  await recoverTransactions();

  const tlsOpts = tlsOptions();
  // Trước đây tlsOpts tính xong rồi BỎ KHÔNG — WebSocketServer luôn plaintext.
  // Giờ: có OCPP_TLS_* thì chạy WSS thật qua https.Server; nếu có CA thì
  // enforce mTLS (rejectUnauthorized) — charge point không có client cert
  // hợp lệ bị từ chối ngay handshake.
  let wss: WebSocketServer;
  let httpsServer: ReturnType<typeof createHttpsServer> | null = null;
  if (tlsOpts) {
    httpsServer = createHttpsServer({
      cert: tlsOpts.cert,
      key: tlsOpts.key,
      ca: tlsOpts.ca,
      requestCert: !!tlsOpts.ca,
      rejectUnauthorized: !!tlsOpts.ca,
    });
    wss = new WebSocketServer({ server: httpsServer });
    httpsServer.listen(PORT);
  } else {
    wss = new WebSocketServer({ port: PORT });
  }

  console.log(`⚡ OCPP 1.6-J CSMS listening on ${tlsOpts ? "wss" : "ws"}://localhost:${PORT}/ocpp/{stationId}`);
  console.log(`   Health: http://localhost:${HEALTH_PORT}/health`);

  wss.on("connection", (ws, req) => {
    // BUGFIX race condition: charge point gửi BootNotification NGAY khi handshake
    // xong, trong khi ta còn đang await tra cứu DB. Nếu đăng ký listener sau các
    // await đó, frame đầu tiên bị drop âm thầm và trụ không bao giờ boot được.
    // Giải pháp: đăng ký listener đồng bộ ngay lập tức; handler chờ setup hoàn tất
    // qua readyPromise. Listener ws không buffer message trước khi đăng ký.
    let resolveReady!: (entry: ConnectionEntry | null) => void;
    const readyPromise = new Promise<ConnectionEntry | null>((r) => { resolveReady = r; });
    let entryRef: ConnectionEntry | null = null;
    let cpId = "";

    ws.on("message", async (raw) => {
      const entry = await readyPromise;
      if (!entry) return;

      // Rate limit check
      if (!manager.checkRateLimit(cpId)) {
        logger.warn({ cp: cpId }, "Rate limited");
        return;
      }

      let frame: OcppCall;
      try {
        frame = JSON.parse(raw.toString());
      } catch {
        return;
      }
      if (!Array.isArray(frame) || frame[0] !== 2) return;

      const [, uniqueId, action, payload] = frame;
      manager.recordMessage(cpId);

      try {
        await handleOcppCall(ws, entry, action, payload, uniqueId, sendResult, sendError, log);
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        log(cpId, `Error handling ${action}: ${msg}`);
        if (action === "MeterValues" || action === "StopTransaction" || action === "StatusNotification") {
          bufferMessage(cpId, action, payload);
        }
        sendError(ws, uniqueId, "InternalError", msg || "error");
      }
    });

    ws.on("close", () => {
      if (entryRef) {
        manager.disconnect(cpId);
        log(cpId, "Disconnected");
      }
    });

    ws.on("error", (e) => log(cpId || "?", "WS error:", e.message));

    (async () => {
      // Authenticate by shared secret
      if (req.headers["x-ocpp-secret"] !== SECRET) {
        ws.close(1008, "Missing/invalid OCPP_SECRET");
        resolveReady(null);
        return;
      }

      // Extract stationId from URL
      const url = req.url || "";
      const m = url.match(/\/ocpp\/(.+)$/);
      const chargePointId = m ? decodeURIComponent(m[1]) : "";
      cpId = chargePointId;

      // Verify station exists
      const station = await prisma.station.findUnique({
        where: { id: chargePointId },
        select: { id: true, name: true },
      });
      if (!station) {
        log(chargePointId, "Rejected: unknown station");
        ws.close(1008, "Unknown charge point");
        resolveReady(null);
        return;
      }

      // Load connectors
      const slots = await prisma.slot.findMany({
        where: { stationId: station.id },
        orderBy: { slotNumber: "asc" },
        select: { id: true },
      });

      // Register connection
      const entry = manager.connect(chargePointId, ws, slots.length);
      entryRef = entry;
      log(chargePointId, `Connected — "${station.name}", ${slots.length} connectors`);

      // Flush and replay buffered messages for this charge point on reconnect
      const buffered = flushBuffer(chargePointId);
      if (buffered.length > 0) {
        log(chargePointId, `Replaying ${buffered.length} buffered messages`);
        for (const msg of buffered) {
          try {
            const payload =
              msg.payload && typeof msg.payload === "object"
                ? (msg.payload as Record<string, unknown>)
                : undefined;
            await handleOcppCall(ws, entry, msg.action, payload, `replay-${Date.now()}`, () => {}, () => {}, log);
          } catch (replayErr: unknown) {
            log(chargePointId, `Replay failed for ${msg.action}: ${replayErr instanceof Error ? replayErr.message : String(replayErr)}`);
            rebufferMessage(msg);
          }
        }
      }

      resolveReady(entry);
    })().catch((e) => {
      log(cpId || "?", `Connection setup error: ${e?.message}`);
      try { ws.close(1011, "Setup error"); } catch { /* noop */ }
      resolveReady(null);
    });
  });

  // ── Health check server ──
  const healthServer = createServer((req, res) => {
    if (req.url === "/health") {
      const health = manager.getHealthReport();
      const buffer = getBufferStats();
      const status = health.online > 0 ? 200 : 503;
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify({
        status: health.online > 0 ? "ok" : "degraded",
        ocpp: health,
        buffer,
        activeTransactions: getActiveTransactionCount(),
        uptime: Math.floor(process.uptime()),
        timestamp: new Date().toISOString(),
      }));
    } else if (req.url === "/health/chargepoints") {
      const online = manager.getOnline();
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({
        chargePoints: online.map((e) => ({
          id: e.chargePointId,
          model: e.state.model,
          vendor: e.state.vendor,
          firmware: e.state.firmwareVersion,
          connected: e.connectedAt,
          messages: e.messageCount,
          connectors: Object.fromEntries(
            Array.from(e.state.connectors.entries()).map(([id, c]) => [id, c.status])
          ),
        })),
      }));
    } else {
      res.writeHead(404);
      res.end();
    }
  });
  healthServer.listen(HEALTH_PORT);

  // ── Periodic cleanup ──
  setInterval(() => {
    const cleaned = manager.cleanup();
    if (cleaned.length > 0) {
      logger.info({ count: cleaned.length }, "Cleaned stale OCPP connections");
    }
  }, 60_000);

  // ── Watchdog: auto-finalize stuck sessions >24h ──
  setInterval(async () => {
    const stuck = await prisma.chargingSession.findMany({
      where: {
        status: "ACTIVE",
        startTime: { lte: new Date(Date.now() - 24 * 3600000) },
      },
      select: { id: true },
    });
    for (const s of stuck) {
      try {
        const { finalizeSession } = await import("../lib/session");
        await finalizeSession(s.id);
        logger.info({ sessionId: s.id }, "Watchdog auto-finalized stuck session");
      } catch { /* already finalized or in progress */ }
    }
  }, 300_000); // every 5 minutes

  // Graceful shutdown: đóng WS + health + persist buffer (ponytail: wss trong scope main)
  const shutdown = await import("../lib/shutdown");
  shutdown.register("ocpp-server", async () => {
    await new Promise<void>((resolve) => wss.close(() => resolve()));
    healthServer.close();
    await persistBuffer();
    logger.info("OCPP server shut down");
  });
  shutdown.start();
}

main().catch((e) => {
  logger.error(e, "OCPP server fatal");
  process.exit(1);
});
