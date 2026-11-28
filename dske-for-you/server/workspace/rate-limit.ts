// Fixed-window, in-process rate limiter for mutations (per user). Bounded memory.
// One API instance today; if the API is scaled out, move the buckets to a shared store.
type Bucket = { count: number; resetAt: number };

export function createRateLimiter(opts: { max: number; windowMs: number; maxKeys?: number }) {
  const maxKeys = opts.maxKeys ?? 10_000;
  const buckets = new Map<string, Bucket>();
  return {
    /** Records one hit; returns false when the key is over its limit for the current window. */
    hit(key: string, now = Date.now()): boolean {
      let bucket = buckets.get(key);
      if (!bucket || bucket.resetAt <= now) {
        if (buckets.size >= maxKeys) {
          for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k);
          if (buckets.size >= maxKeys) buckets.delete(buckets.keys().next().value as string);
        }
        bucket = { count: 0, resetAt: now + opts.windowMs };
        buckets.set(key, bucket);
      }
      bucket.count += 1;
      return bucket.count <= opts.max;
    },
    reset() {
      buckets.clear();
    },
    size: () => buckets.size,
  };
}

/** Customers: 30 changes a minute is far above real use (start, order, pay) and stops scripted abuse. */
export const customerLimiter = createRateLimiter({ max: 30, windowMs: 60_000 });
/** Staff work in bursts at the desk and kitchen. */
export const staffLimiter = createRateLimiter({ max: 120, windowMs: 60_000 });
