/**
 * Environment Variable Validation
 *
 * Validates all required environment variables on startup.
 * Fails fast with clear error messages if any are missing or invalid.
 *
 * Usage:
 *   import { validateEnv } from "@/lib/env";
 *   validateEnv();
 */

interface EnvConfig {
  name: string;
  required: boolean;
  default?: string;
  validate?: (value: string) => boolean;
  message?: string;
}

const envSchema: EnvConfig[] = [
  // Database
  {
    name: "DATABASE_URL",
    required: true,
    validate: (v) => v.startsWith("postgresql://") || v.startsWith("postgres://"),
    message: "Must be a valid PostgreSQL connection string (postgresql:// or postgres://)",
  },

  // Redis (optional in single-instance dev/test)
  {
    name: "REDIS_URL",
    required: false,
    default: "redis://localhost:6379",
    validate: (v) => v.startsWith("redis://") || v.startsWith("rediss://"),
    message: "Must be a valid Redis connection string",
  },

  // JWT
  {
    name: "JWT_SECRET",
    required: true,
    validate: (v) => v.length >= 16,
    message: "Must be at least 16 characters",
  },
  {
    name: "JWT_REFRESH_SECRET",
    required: true,
    validate: (v) => v.length >= 16,
    message: "Must be at least 16 characters",
  },

  // App
  {
    name: "NEXT_PUBLIC_API_URL",
    required: false,
    default: "http://localhost:3000",
    validate: (v) => v.startsWith("http://") || v.startsWith("https://"),
    message: "Must be a valid URL",
  },

  // OCPP & Cron
  {
    name: "OCPP_PORT",
    required: false,
    default: "9220",
    validate: (v) => /^\d+$/.test(v),
  },
  {
    name: "OCPP_SECRET",
    required: false,
    validate: (v) => v.length >= 8,
  },
  {
    name: "CRON_SECRET",
    required: false,
    validate: (v) => v.length >= 8,
  },

  // Payment (optional but validated if present)
  {
    name: "VNPAY_TMN_CODE",
    required: false,
    validate: (v) => v.length > 0,
  },
  {
    name: "VNPAY_HASH_SECRET",
    required: false,
    validate: (v) => v.length > 0,
  },

  // Observability (optional)
  {
    name: "SENTRY_DSN",
    required: false,
  },
];

interface ValidationResult {
  success: boolean;
  errors: string[];
  warnings: string[];
  env: Record<string, string>;
}

export function validateEnv(): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const env: Record<string, string> = {};

  for (const config of envSchema) {
    const value = process.env[config.name];

    if (!value && config.required) {
      errors.push(`❌ ${config.name}: Missing required environment variable`);
      if (config.message) {
        errors.push(`   ${config.message}`);
      }
      continue;
    }

    if (!value && config.default) {
      env[config.name] = config.default;
      warnings.push(`⚠️ ${config.name}: Using default value "${config.default}"`);
      continue;
    }

    if (value && config.validate && !config.validate(value)) {
      errors.push(`❌ ${config.name}: Invalid value`);
      if (config.message) {
        errors.push(`   ${config.message}`);
      }
      continue;
    }

    if (value) {
      env[config.name] = value;
    }
  }

  // Additional security checks
  if (env.JWT_SECRET && env.JWT_SECRET.length < 32) {
    warnings.push(`⚠️ JWT_SECRET: Consider using at least 32 characters for better security`);
  }

  if (env.JWT_REFRESH_SECRET && env.JWT_REFRESH_SECRET.length < 32) {
    warnings.push(`⚠️ JWT_REFRESH_SECRET: Consider using at least 32 characters for better security`);
  }

  // Check for common mistakes
  if (process.env.NODE_ENV === "production") {
    if (process.env.DATABASE_URL?.includes("localhost")) {
      warnings.push(`⚠️ DATABASE_URL: Using localhost in production`);
    }
    if (process.env.REDIS_URL?.includes("localhost")) {
      warnings.push(`⚠️ REDIS_URL: Using localhost in production`);
    }
  }

  return {
    success: errors.length === 0,
    errors,
    warnings,
    env,
  };
}

/**
 * Validate environment and exit if critical errors
 */
export function validateEnvOrExit(): void {
  const result = validateEnv();

  // Print warnings
  for (const warning of result.warnings) {
    console.warn(warning);
  }

  if (!result.success) {
    console.error("\n❌ Environment validation failed:\n");
    for (const error of result.errors) {
      console.error(error);
    }
    console.error("\nPlease fix the above errors and try again.\n");
    process.exit(1);
  }

  console.log("✅ Environment validated successfully\n");
}

/**
 * Get validated env value with type safety
 */
export function getEnv(key: string, defaultValue?: string): string {
  const value = process.env[key] || defaultValue;
  if (!value) {
    throw new Error(`Environment variable ${key} is not set`);
  }
  return value;
}

/**
 * Get optional env value
 */
export function getOptionalEnv(key: string, defaultValue?: string): string | undefined {
  return process.env[key] || defaultValue;
}

/**
 * Check if running in production
 */
export function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

/**
 * Check if running in development
 */
export function isDevelopment(): boolean {
  return process.env.NODE_ENV === "development";
}
