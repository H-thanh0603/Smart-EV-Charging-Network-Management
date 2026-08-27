/**
 * Graceful Shutdown Handler
 *
 * Handles SIGTERM/SIGINT signals for clean shutdown.
 * Ensures all resources are properly released.
 *
 * Usage:
 *   import { shutdownManager } from "@/lib/shutdown";
 *   shutdownManager.register("database", () => prisma.$disconnect());
 *   shutdownManager.start();
 */

type ShutdownHandler = () => Promise<void>;

interface ShutdownState {
  isShuttingDown: boolean;
  handlers: Map<string, ShutdownHandler>;
  shutdownTimeout: number;
}

const state: ShutdownState = {
  isShuttingDown: false,
  handlers: new Map(),
  shutdownTimeout: 30000, // 30 seconds max
};

/**
 * Register a shutdown handler
 */
export function register(name: string, handler: ShutdownHandler): void {
  state.handlers.set(name, handler);
}

/**
 * Unregister a shutdown handler
 */
export function unregister(name: string): void {
  state.handlers.delete(name);
}

/**
 * Perform graceful shutdown
 */
async function shutdown(signal: string): Promise<void> {
  if (state.isShuttingDown) {
    console.log("⚠️ Shutdown already in progress");
    return;
  }

  state.isShuttingDown = true;
  console.log(`\n🛑 Received ${signal}. Starting graceful shutdown...`);

  // Set timeout for forced shutdown
  const forceShutdownTimer = global.setTimeout(() => {
    console.error("❌ Shutdown timeout exceeded. Forcing exit...");
    process.exit(1);
  }, state.shutdownTimeout);

  // Run all shutdown handlers
  const handlers = Array.from(state.handlers.entries());
  const results = await Promise.allSettled(
    handlers.map(async ([name, handler]) => {
      try {
        console.log(`  🔄 Shutting down ${name}...`);
        await handler();
        console.log(`  ✅ ${name} shut down successfully`);
      } catch (error) {
        console.error(`  ❌ Error shutting down ${name}:`, error);
        throw error;
      }
    })
  );

  // Check for failures
  const failures = results.filter((r) => r.status === "rejected");
  if (failures.length > 0) {
    console.error(`\n⚠️ ${failures.length} shutdown handler(s) failed`);
  }

  clearTimeout(forceShutdownTimer);
  console.log("✅ Graceful shutdown complete");
  process.exit(0);
}

/**
 * Start listening for shutdown signals
 */
export function start(): void {
  if (state.isShuttingDown) return;

  // Handle SIGTERM (Docker, Kubernetes)
  process.on("SIGTERM", () => shutdown("SIGTERM"));

  // Handle SIGINT (Ctrl+C)
  process.on("SIGINT", () => shutdown("SIGINT"));

  // Handle uncaught errors
  process.on("uncaughtException", (error) => {
    console.error("❌ Uncaught exception:", error);
    shutdown("uncaughtException");
  });

  // Handle unhandled rejections
  process.on("unhandledRejection", (reason) => {
    console.error("❌ Unhandled rejection:", reason);
    shutdown("unhandledRejection");
  });

  console.log("✅ Shutdown handlers registered");
}

/**
 * Check if shutdown is in progress
 */
export function isShuttingDown(): boolean {
  return state.isShuttingDown;
}

/**
 * Set shutdown timeout
 */
export function setShutdownTimeout(ms: number): void {
  state.shutdownTimeout = ms;
}

/**
 * Get shutdown state
 */
export function getState(): ShutdownState {
  return { ...state };
}

// ============================================================
// DEFAULT HANDLERS
// ============================================================

/**
 * Register default shutdown handlers for common resources
 */
export function registerDefaults(): void {
  // Prisma
  register("prisma", async () => {
    const { prisma } = await import("@/lib/prisma");
    await prisma.$disconnect();
  });

  // Redis (if available)
  register("redis", async () => {
    try {
      const { close } = await import("@/lib/cache");
      await close();
    } catch {
      // Redis may not be available
    }
  });

  // OCPP Server (if running)
  register("ocpp", async () => {
    try {
      // Stop OCPP server if it's running
      // This would be called if we have a global OCPP server instance
    } catch {
      // OCPP may not be running
    }
  });
}

// ============================================================
// EXPORT
// ============================================================

export default {
  register,
  unregister,
  start,
  isShuttingDown,
  setShutdownTimeout,
  getState,
  registerDefaults,
};
