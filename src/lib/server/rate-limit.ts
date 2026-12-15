export interface RateLimitResult {
  ok: boolean;
  retryAfterSec: number;
}

/**
 * In-memory sliding window. On Vercel each server instance has its own map,
 * so this is a basic guard, not a global quota. Good enough to stop a single
 * hot instance from draining the OpenAI budget.
 */
export function createRateLimiter() {
  const buckets = new Map<string, number[]>();

  return function rateLimit(
    key: string,
    limit: number,
    windowMs: number,
    now = Date.now()
  ): RateLimitResult {
    const windowStart = now - windowMs;
    const recent = (buckets.get(key) ?? []).filter((stamp) => stamp > windowStart);
    if (recent.length >= limit) {
      const retryAfterSec = Math.max(1, Math.ceil((recent[0] + windowMs - now) / 1000));
      buckets.set(key, recent);
      return { ok: false, retryAfterSec };
    }
    recent.push(now);
    buckets.set(key, recent);
    return { ok: true, retryAfterSec: 0 };
  };
}

export const rateLimit = createRateLimiter();
