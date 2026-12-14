import { randomUUID } from "crypto";
import Redis from "ioredis";
import type { Redis as UpstashRedis } from "@upstash/redis";
import { createUpstashRedisClient, upstashRedis } from "../../lib/redis";

interface MemoryEntry {
  value: string;
  expiresAt: number;
}

interface MemoryLockEntry {
  token: string;
  expiresAt: number;
}

interface MemoryRateEntry {
  count: number;
  resetAt: number;
}

const MAX_MEMORY_ENTRIES = 2000;

const RELEASE_LOCK_LUA = `
if redis.call("get", KEYS[1]) == ARGV[1] then
  return redis.call("del", KEYS[1])
else
  return 0
end
`;

export const CACHE_KEYS = {
  electionsAll: "elections:all",
  electionsScope: (className?: string | null, section?: string | null) =>
    `elections:scope:${(className || "all").toLowerCase()}:${(section || "all").toLowerCase()}`,
  candidatesByElection: (electionId: string) => `candidates:${electionId}`,
  resultsMasked: (electionId: string) => `results:${electionId}:masked`,
  resultsFull: (electionId: string) => `results:${electionId}:full`,
  resultsLiveCount: (electionId: string) => `results:${electionId}:live-count`,
  resultsPublicLive: "results:public:live",
  reportsAdmin: "reports:admin"
};

export interface CacheHealthStatus {
  status: "connected" | "degraded";
  mode: "redis" | "fallback-memory";
  latencyMs?: number;
  reason?: string;
}

class ResilientCacheService {
  private upstash: UpstashRedis | null = null;
  private redis: Redis | null = null;
  private redisReady = false;
  private fallbackWarned = false;

  private readonly memoryCache = new Map<string, MemoryEntry>();
  private readonly memoryLocks = new Map<string, MemoryLockEntry>();
  private readonly memoryRates = new Map<string, MemoryRateEntry>();

  constructor(redisUrl?: string) {
    this.upstash = upstashRedis;
    if (!this.upstash) {
      this.initRedis(redisUrl ?? process.env.REDIS_URL);
    }
  }

  getMode(): "redis" | "fallback-memory" {
    if (this.upstash) return "redis";
    return this.redis && this.redisReady ? "redis" : "fallback-memory";
  }

  private initRedis(rawUrl?: string) {
    const url = rawUrl?.trim();
    if (!url) {
      this.redis = null;
      this.redisReady = false;
      return;
    }

    try {
      const isTls = url.startsWith("rediss://");
      const client = new Redis(url, {
        maxRetriesPerRequest: 1,
        connectTimeout: 2000,
        enableOfflineQueue: false,
        ...(isTls ? { tls: {} } : {}),
        retryStrategy: (times: number) => {
          if (times > 5) {
            return null;
          }
          return Math.min(times * 250, 2000);
        }
      });

      client.on("ready", () => {
        this.redisReady = true;
        this.fallbackWarned = false;
      });

      client.on("close", () => {
        this.redisReady = false;
      });

      client.on("end", () => {
        this.redisReady = false;
      });

      client.on("error", (err: Error) => {
        this.redisReady = false;
        if (!this.fallbackWarned) {
          this.fallbackWarned = true;
          console.warn(
            `[VoteGuard Cache] Redis unavailable (${err.message}); using graceful in-memory fallback.`
          );
        }
      });

      this.redis = client;
    } catch (error) {
      this.redis = null;
      this.redisReady = false;
      if (!this.fallbackWarned) {
        this.fallbackWarned = true;
        console.warn(
          "[VoteGuard Cache] Redis initialization skipped; using graceful in-memory fallback.",
          error instanceof Error ? error.message : ""
        );
      }
    }
  }

  private isRedisUsable(): boolean {
    return Boolean(this.redis && this.redisReady && this.redis.status === "ready");
  }

  private pruneMemoryCache() {
    const now = Date.now();
    for (const [key, entry] of this.memoryCache.entries()) {
      if (entry.expiresAt <= now) {
        this.memoryCache.delete(key);
      }
    }

    while (this.memoryCache.size > MAX_MEMORY_ENTRIES) {
      const oldestKey = this.memoryCache.keys().next().value;
      if (!oldestKey) break;
      this.memoryCache.delete(oldestKey);
    }
  }

  private pruneExpiredLocks() {
    const now = Date.now();
    for (const [key, lock] of this.memoryLocks.entries()) {
      if (lock.expiresAt <= now) {
        this.memoryLocks.delete(key);
      }
    }
  }

  async getJson<T>(key: string): Promise<T | null> {
    if (this.upstash) {
      try {
        const val = await this.upstash.get<T>(key);
        if (val === null || val === undefined) return null;
        if (typeof val === "string") {
          try {
            return JSON.parse(val) as T;
          } catch {
            return val as unknown as T;
          }
        }
        return val;
      } catch {
        // Fall through to in-memory fallback on transient Upstash error
      }
    }

    if (this.isRedisUsable() && this.redis) {
      try {
        const raw = await this.redis.get(key);
        if (!raw) return null;
        return JSON.parse(raw) as T;
      } catch {
        this.redisReady = false;
      }
    }

    const entry = this.memoryCache.get(key);
    if (!entry) return null;
    if (entry.expiresAt <= Date.now()) {
      this.memoryCache.delete(key);
      return null;
    }

    try {
      return JSON.parse(entry.value) as T;
    } catch {
      this.memoryCache.delete(key);
      return null;
    }
  }

  async setJson<T>(key: string, value: T, ttlSeconds = 30): Promise<void> {
    const serialized = JSON.stringify(value);
    const safeTtl = Math.max(1, Math.floor(ttlSeconds));

    if (this.upstash) {
      try {
        await this.upstash.set(key, serialized, { ex: safeTtl });
        return;
      } catch {
        // Fall through to in-memory fallback
      }
    }

    if (this.isRedisUsable() && this.redis) {
      try {
        await this.redis.set(key, serialized, "EX", safeTtl);
        return;
      } catch {
        this.redisReady = false;
      }
    }

    this.pruneMemoryCache();
    this.memoryCache.set(key, {
      value: serialized,
      expiresAt: Date.now() + safeTtl * 1000
    });
  }

  async del(key: string): Promise<void> {
    this.memoryCache.delete(key);

    if (this.upstash) {
      try {
        await this.upstash.del(key);
        return;
      } catch {
        // Fall through
      }
    }

    if (this.isRedisUsable() && this.redis) {
      try {
        await this.redis.del(key);
      } catch {
        this.redisReady = false;
      }
    }
  }

  async delByPrefix(prefix: string): Promise<void> {
    for (const key of Array.from(this.memoryCache.keys())) {
      if (key.startsWith(prefix)) {
        this.memoryCache.delete(key);
      }
    }

    if (this.upstash) {
      try {
        let cursor = "0";
        do {
          const [nextCursor, keys] = await this.upstash.scan(cursor, {
            match: `${prefix}*`,
            count: 100
          });
          cursor = String(nextCursor);
          if (keys.length > 0) {
            await this.upstash.del(...keys);
          }
        } while (cursor !== "0");
        return;
      } catch {
        // Fall through
      }
    }

    if (this.isRedisUsable() && this.redis) {
      try {
        let cursor = "0";
        do {
          const [nextCursor, keys] = await this.redis.scan(
            cursor,
            "MATCH",
            `${prefix}*`,
            "COUNT",
            100
          );
          cursor = nextCursor;
          if (keys.length > 0) {
            await this.redis.del(...keys);
          }
        } while (cursor !== "0");
      } catch {
        this.redisReady = false;
      }
    }
  }

  private getVoteLockKey(electionId: string, voterId: string): string {
    return `vote:lock:${electionId}:${voterId}`;
  }

  /**
   * Acquires a short-lived vote lock using Redis SET NX PX (or atomic in-memory Map fallback).
   * Returns a unique lock token on success, or null if another submission is in progress.
   */
  async acquireVoteLock(
    electionId: string,
    voterId: string,
    ttlMs = 10000
  ): Promise<string | null> {
    const key = this.getVoteLockKey(electionId, voterId);
    const token = randomUUID();
    const safeTtl = Math.max(500, Math.floor(ttlMs));

    if (this.upstash) {
      try {
        const result = await this.upstash.set(key, token, {
          nx: true,
          px: safeTtl
        });
        return result === "OK" ? token : null;
      } catch {
        // Fall through to memory lock
      }
    }

    if (this.isRedisUsable() && this.redis) {
      try {
        const result = await this.redis.set(key, token, "PX", safeTtl, "NX");
        return result === "OK" ? token : null;
      } catch {
        this.redisReady = false;
      }
    }

    // Synchronous atomic check-and-set on the Node.js event loop
    this.pruneExpiredLocks();
    const existing = this.memoryLocks.get(key);
    if (existing && existing.expiresAt > Date.now()) {
      return null;
    }

    this.memoryLocks.set(key, {
      token,
      expiresAt: Date.now() + safeTtl
    });
    return token;
  }

  async releaseVoteLock(
    electionId: string,
    voterId: string,
    token: string
  ): Promise<void> {
    const key = this.getVoteLockKey(electionId, voterId);

    const memLock = this.memoryLocks.get(key);
    if (memLock && memLock.token === token) {
      this.memoryLocks.delete(key);
    }

    if (this.upstash) {
      try {
        await this.upstash.eval(RELEASE_LOCK_LUA, [key], [token]);
        return;
      } catch {
        // Fall through
      }
    }

    if (this.isRedisUsable() && this.redis) {
      try {
        await this.redis.eval(RELEASE_LOCK_LUA, 1, key, token);
      } catch {
        this.redisReady = false;
      }
    }
  }

  async incrementRateLimit(
    key: string,
    windowMs: number
  ): Promise<{ totalHits: number; resetTime: Date }> {
    const safeWindow = Math.max(1000, windowMs);

    if (this.upstash) {
      try {
        const hits = await this.upstash.incr(key);
        let pttl = await this.upstash.pttl(key);
        if (hits === 1 || pttl < 0) {
          await this.upstash.pexpire(key, safeWindow);
          pttl = safeWindow;
        }
        return {
          totalHits: hits,
          resetTime: new Date(Date.now() + pttl)
        };
      } catch {
        // Fall through
      }
    }

    if (this.isRedisUsable() && this.redis) {
      try {
        const hits = await this.redis.incr(key);
        let pttl = await this.redis.pttl(key);
        if (hits === 1 || pttl < 0) {
          await this.redis.pexpire(key, safeWindow);
          pttl = safeWindow;
        }
        return {
          totalHits: hits,
          resetTime: new Date(Date.now() + pttl)
        };
      } catch {
        this.redisReady = false;
      }
    }

    const now = Date.now();
    const existing = this.memoryRates.get(key);
    if (!existing || existing.resetAt <= now) {
      const resetAt = now + safeWindow;
      this.memoryRates.set(key, { count: 1, resetAt });
      return { totalHits: 1, resetTime: new Date(resetAt) };
    }

    existing.count += 1;
    return {
      totalHits: existing.count,
      resetTime: new Date(existing.resetAt)
    };
  }

  async decrementRateLimit(key: string): Promise<void> {
    if (this.upstash) {
      try {
        const val = await this.upstash.decr(key);
        if (val < 0) {
          await this.upstash.del(key);
        }
        return;
      } catch {
        // Fall through
      }
    }

    if (this.isRedisUsable() && this.redis) {
      try {
        const val = await this.redis.decr(key);
        if (val < 0) {
          await this.redis.del(key);
        }
        return;
      } catch {
        this.redisReady = false;
      }
    }

    const existing = this.memoryRates.get(key);
    if (existing && existing.count > 0) {
      existing.count -= 1;
    }
  }

  async resetRateLimit(key: string): Promise<void> {
    this.memoryRates.delete(key);

    if (this.upstash) {
      try {
        await this.upstash.del(key);
        return;
      } catch {
        // Fall through
      }
    }

    if (this.isRedisUsable() && this.redis) {
      try {
        await this.redis.del(key);
      } catch {
        this.redisReady = false;
      }
    }
  }

  async ping(): Promise<CacheHealthStatus> {
    if (!this.upstash) {
      this.upstash = createUpstashRedisClient();
    }

    if (this.upstash) {
      const started = Date.now();
      try {
        const reply = await this.upstash.ping();
        if (String(reply).toUpperCase() === "PONG") {
          return {
            status: "connected",
            mode: "redis",
            latencyMs: Date.now() - started
          };
        }
        return {
          status: "degraded",
          mode: "fallback-memory",
          reason: `unexpected_ping_reply:${String(reply)}`
        };
      } catch (err) {
        return {
          status: "degraded",
          mode: "fallback-memory",
          reason: err instanceof Error ? err.message : "upstash_ping_failed"
        };
      }
    }

    if (this.isRedisUsable() && this.redis) {
      const started = Date.now();
      try {
        const reply = await this.redis.ping();
        if (reply === "PONG") {
          return {
            status: "connected",
            mode: "redis",
            latencyMs: Date.now() - started
          };
        }
      } catch {
        this.redisReady = false;
      }
    }

    const hasUrl = Boolean(process.env.UPSTASH_REDIS_REST_URL?.trim());
    const hasToken = Boolean(process.env.UPSTASH_REDIS_REST_TOKEN?.trim());
    const reason = !hasUrl && !hasToken
      ? "upstash_env_not_set"
      : !hasUrl
        ? "missing_upstash_url"
        : "missing_upstash_token";

    return {
      status: "degraded",
      mode: "fallback-memory",
      reason
    };
  }

  clearMemoryFallback(): void {
    this.memoryCache.clear();
    this.memoryLocks.clear();
    this.memoryRates.clear();
  }

  async close(): Promise<void> {
    if (this.redis) {
      try {
        await this.redis.quit();
      } catch {
        this.redis.disconnect();
      }
      this.redis = null;
      this.redisReady = false;
    }
  }
}

export const cacheService = new ResilientCacheService();

export const invalidateElectionCaches = async (electionId?: string) => {
  const tasks: Promise<void>[] = [
    cacheService.delByPrefix("elections:"),
    cacheService.del(CACHE_KEYS.resultsPublicLive),
    cacheService.del(CACHE_KEYS.reportsAdmin)
  ];

  if (electionId) {
    tasks.push(
      cacheService.delByPrefix(`candidates:${electionId}`),
      cacheService.delByPrefix(`results:${electionId}:`)
    );
  }

  await Promise.all(tasks);
};

export const invalidateCandidateCaches = async (electionId: string) => {
  await Promise.all([
    cacheService.delByPrefix(`candidates:${electionId}`),
    cacheService.delByPrefix(`results:${electionId}:`),
    cacheService.del(CACHE_KEYS.reportsAdmin)
  ]);
};

export const invalidateVoteCaches = async (electionId: string) => {
  await Promise.all([
    cacheService.delByPrefix(`results:${electionId}:`),
    cacheService.del(CACHE_KEYS.resultsPublicLive),
    cacheService.del(CACHE_KEYS.reportsAdmin)
  ]);
};
