import { getOptionalEnv, isProduction, validateEnv } from "@/lib/env";
import { logger } from "@/lib/logger";

// Server startup hook: validate environment once + init Sentry when DSN is configured.
export async function register() {
  if (getOptionalEnv("NEXT_RUNTIME") !== "nodejs") return;

  const envCheck = validateEnv();
  if (envCheck.warnings.length > 0) {
    logger.warn({ warnings: envCheck.warnings }, "env_validation_warnings");
  }
  if (!envCheck.success) {
    logger.error({ errors: envCheck.errors }, "env_validation_failed");
  }

  const dsn = getOptionalEnv("SENTRY_DSN");
  if (dsn) {
    const Sentry = await import("@sentry/nextjs");
    Sentry.init({
      dsn,
      tracesSampleRate: isProduction() ? 0.1 : 1.0,
    });
  }
}
