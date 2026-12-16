/**
 * SiliconVerse AI — Rate Limiting
 * Primary: Upstash Redis (free tier: 10k requests/day)
 * Fallback: In-memory Map (development only, resets on each serverless invocation)
 */

import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';

let redis: Redis | null = null;
let ratelimit: Ratelimit | null = null;

function getRedis() {
  if (!redis && process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
    redis = new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL,
      token: process.env.UPSTASH_REDIS_REST_TOKEN,
    });
    ratelimit = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(10, '60 s'), // 10 requests per 60 seconds
      prefix: 'siliconverse:rl',
    });
  }
  return ratelimit;
}

// In-memory fallback for development (no Upstash configured)
const memoryStore = new Map<string, { count: number; resetAt: number }>();

function memoryRateLimit(identifier: string, limit: number = 10, windowMs: number = 60000): { allowed: boolean; remaining: number } {
  const now = Date.now();
  const record = memoryStore.get(identifier);

  if (!record || now > record.resetAt) {
    memoryStore.set(identifier, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: limit - 1 };
  }

  if (record.count >= limit) {
    return { allowed: false, remaining: 0 };
  }

  record.count += 1;
  return { allowed: true, remaining: limit - record.count };
}

export async function rateLimit(identifier: string, limit = 10, window = '60 s') {
  // Use Upstash if configured, otherwise fall back to memory
  const rl = getRedis();
  if (rl) {
    const result = await rl.limit(identifier);
    return {
      allowed: result.allowed,
      remaining: result.remaining,
      reset: result.reset,
    };
  }

  // Fallback: memory-based (not shared across serverless instances)
  const result = memoryRateLimit(identifier, limit);
  return {
    allowed: result.allowed,
    remaining: result.remaining,
    reset: Date.now() + 60000,
  };
}
