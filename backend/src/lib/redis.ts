import { Redis } from "@upstash/redis";

/**
 * Creates an Upstash HTTP REST Redis client when UPSTASH_REDIS_REST_URL and
 * UPSTASH_REDIS_REST_TOKEN are configured. Stateless HTTPS REST avoids TCP
 * cold-start overhead on Vercel Serverless Functions.
 */
const stripQuotes = (value?: string): string | undefined =>
  value?.trim().replace(/^["']|["']$/g, "").trim();

export const createUpstashRedisClient = (): Redis | null => {
  const url = stripQuotes(process.env.UPSTASH_REDIS_REST_URL);
  const token = stripQuotes(process.env.UPSTASH_REDIS_REST_TOKEN);

  if (!url || !token) {
    return null;
  }

  return new Redis({ url, token });
};

export const upstashRedis = createUpstashRedisClient();
