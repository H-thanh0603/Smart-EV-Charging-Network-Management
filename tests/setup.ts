/**
 * Test Setup — Global mocks and environment configuration
 */
import { vi, beforeAll, afterAll } from "vitest";

// Mock environment variables
process.env.JWT_SECRET = "test-secret-key-for-ci-only-min-16-chars";
process.env.JWT_REFRESH_SECRET = "test-refresh-secret-key-for-ci-min-16";
process.env.DATABASE_URL = "postgresql://test:test@localhost:5432/ev_charging_test?schema=public";
process.env.REDIS_URL = "redis://localhost:6379";
process.env.NODE_ENV = "test";

// Suppress console.log in tests (optional)
// globalThis.console = { ...console, log: vi.fn() };

// Global test timeout
vi.setConfig({ testTimeout: 10000 });
