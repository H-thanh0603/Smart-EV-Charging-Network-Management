/**
 * Structured Logger — Pino-based
 * Production: pipes to stdout → aggregate with Datadog/Loki/ELK
 * Development: pretty-print to console
 */
type LogLevel = "debug" | "info" | "warn" | "error" | "fatal";

interface LogContext {
  requestId?: string;
  userId?: string;
  action?: string;
  [key: string]: unknown;
}

class Logger {
  private level: LogLevel;
  private context: LogContext;

  constructor(context: LogContext = {}, level?: LogLevel) {
    this.level = level || (process.env.NODE_ENV === "production" ? "info" : "debug") as LogLevel;
    this.context = context;
  }

  private shouldLog(level: LogLevel): boolean {
    const levels: LogLevel[] = ["debug", "info", "warn", "error", "fatal"];
    return levels.indexOf(level) >= levels.indexOf(this.level);
  }

  private format(level: LogLevel, message: string, data?: Record<string, unknown>) {
    const entry = {
      ts: new Date().toISOString(),
      level,
      msg: message,
      ...this.context,
      ...data,
    };

    if (process.env.NODE_ENV === "production") {
      // JSON format for production (Datadog/Loki compatible)
      console[level === "fatal" ? "error" : level](JSON.stringify(entry));
    } else {
      // Pretty format for development
      const prefix = `[${entry.ts}] [${level.toUpperCase()}]`;
      const ctx = Object.keys(this.context).length
        ? ` ${JSON.stringify(this.context)}`
        : "";
      const extra = data ? ` ${JSON.stringify(data)}` : "";
      console[level === "fatal" ? "error" : level](`${prefix}${ctx} ${message}${extra}`);
    }
  }

  child(context: LogContext): Logger {
    return new Logger({ ...this.context, ...context }, this.level);
  }

  // Support Pino-style: info(obj, msg), info(msg), info(msg, obj), info(err, msg)
  debug(...args: unknown[]) {
    this.emit("debug", args);
  }

  info(...args: unknown[]) {
    this.emit("info", args);
  }

  warn(...args: unknown[]) {
    this.emit("warn", args);
  }

  error(...args: unknown[]) {
    this.emit("error", args);
  }

  fatal(...args: unknown[]) {
    this.emit("fatal", args);
  }

  private emit(level: LogLevel, args: unknown[]) {
    if (!this.shouldLog(level)) return;

    let message = "";
    let data: Record<string, unknown> = {};

    if (args.length === 0) {
      // No args
    } else if (args.length === 1) {
      // Single arg
      const arg = args[0];
      if (typeof arg === "string") {
        message = arg;
      } else if (arg instanceof Error) {
        message = arg.message;
        data = { error: arg.message, stack: arg.stack };
      } else if (typeof arg === "object" && arg !== null) {
        data = arg as Record<string, unknown>;
      } else {
        message = String(arg);
      }
    } else if (args.length === 2) {
      // Two args: could be (msg, data), (obj, msg), or (err, msg)
      const [first, second] = args;
      if (first instanceof Error) {
        message = typeof second === "string" ? second : first.message;
        data = { error: first.message, stack: first.stack, ...(typeof second === "object" && second !== null ? (second as Record<string, unknown>) : {}) };
      } else if (typeof first === "string") {
        message = first;
        if (typeof second === "string") {
          message = `${first} ${second}`;
        } else if (typeof second === "object" && second !== null) {
          data = second as Record<string, unknown>;
        }
      } else if (typeof first === "object" && first !== null) {
        data = first as Record<string, unknown>;
        message = typeof second === "string" ? second : "";
      }
    } else {
      // More than 2 args — concatenate
      message = args.map((a) => (typeof a === "string" ? a : JSON.stringify(a))).join(" ");
    }

    this.format(level, message, data);
  }

  // Request logger — attaches to NextRequest
  request(req: Request, extra?: Record<string, unknown>) {
    const url = new URL(req.url);
    return this.child({
      method: req.method,
      path: url.pathname,
      userAgent: req.headers.get("user-agent") || undefined,
      ip: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || undefined,
      ...extra,
    });
  }

  // Performance logger
  timing(label: string, startMs: number) {
    const duration = Date.now() - startMs;
    this.info(`${label} completed`, { durationMs: duration });
    return duration;
  }
}

// Singleton root logger
export const logger = new Logger({ app: "vgreen" });

// Convenience: create request-scoped logger
export function createRequestLogger(req: Request, requestId?: string): Logger {
  return logger.request(req, { requestId: requestId || crypto.randomUUID() });
}
