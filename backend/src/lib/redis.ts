import { Redis } from "@upstash/redis";

/**
 * Creates an Upstash HTTP REST Redis client when UPSTASH_REDIS_REST_URL and
 * UPSTASH_REDIS_REST_TOKEN are configured. Stateless HTTPS REST avoids TCP
 * cold-start overhead on Vercel Serverless Functions.
 */
export const createUpstashRedisClient = (): Redis | null => {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (!url || !token) {
    return null;
  }

  return new Redis({ url, token });
};

export const upstashRedis = createUpstashRedisClient();
