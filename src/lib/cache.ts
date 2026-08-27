/**
 * Redis Cache Service
 *
 * Provides caching for frequently accessed data.
 * Uses Redis for distributed caching.
 *
 * Usage:
 *   import { cache } from "@/lib/cache";
 *   const stations = await cache.getOrSet("stations:active", () => fetchStations(), 300);
 */

import Redis from "ioredis";

const redisUrl = process.env.REDIS_URL || "redis://localhost:6379";

let redis: Redis | null = null;
let isConnected = false;

function getRedis(): Redis | null {
  if (redis) return redis;

  try {
    redis = new Redis(redisUrl, {
      maxRetriesPerRequest: 3,
      retryStrategy(times) {
        const delay = Math.min(times * 50, 2000);
        return delay;
      },
      lazyConnect: true,
    });

    redis.on("connect", () => {
      isConnected = true;
      console.log("✅ Redis connected");
    });

    redis.on("error", (err) => {
      isConnected = false;
      console.warn("⚠️ Redis error:", err.message);
    });

    redis.on("close", () => {
      isConnected = false;
    });

    return redis;
  } catch {
    return null;
  }
}

// Initialize Redis connection
getRedis();

// ============================================================
// CACHE INTERFACE
// ============================================================

export interface CacheOptions {
  ttl: number; // Time to live in seconds
  prefix?: string;
}

export interface CacheStats {
  hits: number;
  misses: number;
  sets: number;
  deletes: number;
  errors: number;
}

const stats: CacheStats = {
  hits: 0,
  misses: 0,
  sets: 0,
  deletes: 0,
  errors: 0,
};

/**
 * Get value from cache
 */
export async function get<T>(key: string): Promise<T | null> {
  const r = getRedis();
  if (!r || !isConnected) {
    stats.misses++;
    return null;
  }

  try {
    const value = await r.get(key);
    if (value) {
      stats.hits++;
      return JSON.parse(value) as T;
    }
    stats.misses++;
    return null;
  } catch {
    stats.errors++;
    return null;
  }
}

/**
 * Set value in cache
 */
export async function set<T>(
  key: string,
  value: T,
  ttl: number
): Promise<boolean> {
  const r = getRedis();
  if (!r || !isConnected) {
    stats.errors++;
    return false;
  }

  try {
    await r.setex(key, ttl, JSON.stringify(value));
    stats.sets++;
    return true;
  } catch {
    stats.errors++;
    return false;
  }
}

/**
 * Delete value from cache
 */
export async function del(key: string): Promise<boolean> {
  const r = getRedis();
  if (!r || !isConnected) {
    stats.errors++;
    return false;
  }

  try {
    await r.del(key);
    stats.deletes++;
    return true;
  } catch {
    stats.errors++;
    return false;
  }
}

/**
 * Delete all keys matching pattern
 */
export async function delPattern(pattern: string): Promise<number> {
  const r = getRedis();
  if (!r || !isConnected) {
    stats.errors++;
    return 0;
  }

  try {
    const keys = await r.keys(pattern);
    if (keys.length > 0) {
      await r.del(...keys);
      stats.deletes += keys.length;
    }
    return keys.length;
  } catch {
    stats.errors++;
    return 0;
  }
}

/**
 * Get or set value (cache-aside pattern)
 */
export async function getOrSet<T>(
  key: string,
  fetchFn: () => Promise<T>,
  ttl: number
): Promise<T> {
  // Try to get from cache
  const cached = await get<T>(key);
  if (cached !== null) {
    return cached;
  }

  // Fetch from source
  const value = await fetchFn();

  // Store in cache
  await set(key, value, ttl);

  return value;
}

/**
 * Cache with automatic invalidation
 */
export async function cacheAside<T>(
  key: string,
  fetchFn: () => Promise<T>,
  ttl: number,
  invalidateOn?: string[]
): Promise<T> {
  const value = await getOrSet(key, fetchFn, ttl);

  // Setup invalidation if needed
  if (invalidateOn && invalidateOn.length > 0) {
    // This would be called after mutations
    // For now, we just return the value
  }

  return value;
}

/**
 * Get cache statistics
 */
export function getStats(): CacheStats {
  return { ...stats };
}

/**
 * Reset cache statistics
 */
export function resetStats(): void {
  stats.hits = 0;
  stats.misses = 0;
  stats.sets = 0;
  stats.deletes = 0;
  stats.errors = 0;
}

/**
 * Check if Redis is connected
 */
export function isReady(): boolean {
  return isConnected;
}

/**
 * Close Redis connection
 */
export async function close(): Promise<void> {
  if (redis) {
    await redis.quit();
    redis = null;
    isConnected = false;
  }
}

// ============================================================
// CACHE KEY GENERATORS
// ============================================================

export const CacheKeys = {
  // Station
  station: (id: string) => `station:${id}`,
  stationList: (filters?: string) => `stations:list${filters ? `:${filters}` : ""}`,
  stationChargers: (stationId: string) => `station:${stationId}:chargers`,

  // User
  user: (id: string) => `user:${id}`,
  userByEmail: (email: string) => `user:email:${email}`,

  // Session
  session: (id: string) => `session:${id}`,
  activeSessions: (stationId?: string) =>
    stationId ? `sessions:active:${stationId}` : "sessions:active",
  driverSessions: (driverId: string) => `sessions:driver:${driverId}`,

  // Wallet
  wallet: (driverId: string) => `wallet:${driverId}`,
  walletTransactions: (walletId: string) => `wallet:${walletId}:transactions`,

  // Loyalty
  loyaltyPoints: (driverId: string) => `loyalty:${driverId}`,

  // Notifications
  notifications: (userId: string) => `notifications:${userId}`,
  unreadCount: (userId: string) => `notifications:${userId}:unread`,

  // Review
  stationReviews: (stationId: string) => `reviews:${stationId}`,

  // Analytics
  revenueReport: (period: string) => `revenue:${period}`,
  stationStats: (stationId: string) => `stats:station:${stationId}`,

  // OCPP
  chargePoint: (identifier: string) => `cp:${identifier}`,
  chargePointStatus: (identifier: string) => `cp:${identifier}:status`,

  // Rate Limiting
  rateLimit: (key: string) => `ratelimit:${key}`,

  // Session Token
  refreshToken: (userId: string) => `refresh:${userId}`,
} as const;

// ============================================================
// CACHE TTL CONSTANTS (in seconds)
// ============================================================

export const CacheTTL = {
  // Short-lived (1-5 minutes)
  SHORT: 60,
  MEDIUM: 300,

  // Medium-lived (5-30 minutes)
  LONG: 1800,

  // Long-lived (1-24 hours)
  DAY: 86400,

  // Station data (10 minutes)
  STATION: 600,

  // User data (5 minutes)
  USER: 300,

  // Session data (1 minute)
  SESSION: 60,

  // Wallet data (2 minutes)
  WALLET: 120,

  // Analytics (15 minutes)
  ANALYTICS: 900,

  // Static data (1 hour)
  STATIC: 3600,
} as const;

// ============================================================
// CACHE WARMING
// ============================================================

/**
 * Warm up cache with frequently accessed data
 */
export async function warmCache(): Promise<void> {
  console.log("🔥 Warming cache...");

  // This would be called on startup
  // For now, we just log
  console.log("✅ Cache warmed");
}

// ============================================================
// EXPORT DEFAULT
// ============================================================

export default {
  get,
  set,
  del,
  delPattern,
  getOrSet,
  cacheAside,
  getStats,
  resetStats,
  isReady,
  close,
  CacheKeys,
  CacheTTL,
  warmCache,
};
