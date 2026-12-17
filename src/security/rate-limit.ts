/**
 * A small rate limit for the app's own endpoints, such as Refresh.
 *
 * Each key (a visitor's address, or "all" for everyone together) may make
 * `limit` requests in any `windowMs`. It counts in memory, so on a host that
 * runs several copies of the app each copy counts on its own. That's fine
 * here: the limit protects Jira, and the 30-second floor in jira/sync.ts
 * already stops each copy from asking Jira more often than that.
 *
 * At most `maxKeys` addresses are remembered; the oldest are dropped first,
 * so a flood of new addresses can't fill the server's memory.
 */
export interface RateLimitOptions {
  limit: number;
  windowMs: number;
  maxKeys?: number;
  now?: () => number;
}

export interface RateLimitResult {
  ok: boolean;
  /** Seconds until the next request would be allowed, when it isn't now. */
  retryAfterSeconds: number;
}

export function createRateLimiter({ limit, windowMs, maxKeys = 10_000, now = Date.now }: RateLimitOptions) {
  const hits = new Map<string, number[]>();

  return {
    check(key: string): RateLimitResult {
      const t = now();
      const recent = (hits.get(key) ?? []).filter((at) => t - at < windowMs);
      if (recent.length >= limit) {
        hits.set(key, recent);
        const oldest = recent[0] ?? t;
        return { ok: false, retryAfterSeconds: Math.max(1, Math.ceil((oldest + windowMs - t) / 1000)) };
      }
      recent.push(t);
      // Re-insert so the Map's order runs from least to most recently used.
      hits.delete(key);
      hits.set(key, recent);
      while (hits.size > maxKeys) {
        const first = hits.keys().next().value;
        if (first === undefined) break;
        hits.delete(first);
      }
      return { ok: true, retryAfterSeconds: 0 };
    },
  };
}

/**
 * The visitor's address, as the host reports it. On Vercel and most proxies
 * the first entry of x-forwarded-for is the visitor. Without one, everyone
 * shares the key "unknown", which only makes the limit stricter.
 */
export function clientKey(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const real = headers.get("x-real-ip")?.trim();
  const key = forwarded || real || "unknown";
  // Addresses are short; anything long or odd is treated as unknown.
  return /^[0-9a-fA-F:.]{1,45}$/.test(key) ? key : "unknown";
}
