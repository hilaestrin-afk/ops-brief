import { describe, expect, it } from "vitest";
import { clientKey, createRateLimiter } from "@/security/rate-limit";

function clock(start = 0) {
  let t = start;
  return { now: () => t, advance: (ms: number) => (t += ms) };
}

describe("the Refresh rate limit", () => {
  it("allows the limit, then refuses with a wait time", () => {
    const c = clock();
    const limiter = createRateLimiter({ limit: 3, windowMs: 60_000, now: c.now });
    expect([1, 2, 3].map(() => limiter.check("a").ok)).toEqual([true, true, true]);
    const refused = limiter.check("a");
    expect(refused.ok).toBe(false);
    expect(refused.retryAfterSeconds).toBe(60);
  });

  it("lets a visitor in again once the oldest press leaves the window", () => {
    const c = clock();
    const limiter = createRateLimiter({ limit: 2, windowMs: 60_000, now: c.now });
    limiter.check("a");
    c.advance(30_000);
    limiter.check("a");
    expect(limiter.check("a").ok).toBe(false);
    c.advance(30_001);
    expect(limiter.check("a").ok).toBe(true);
  });

  it("keeps visitors apart", () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 60_000, now: () => 0 });
    expect(limiter.check("a").ok).toBe(true);
    expect(limiter.check("b").ok).toBe(true);
    expect(limiter.check("a").ok).toBe(false);
  });

  it("forgets the oldest visitors past its size cap, so memory stays small", () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 60_000, maxKeys: 2, now: () => 0 });
    limiter.check("a");
    limiter.check("b");
    limiter.check("c");
    expect(limiter.check("a").ok).toBe(true);
    expect(limiter.check("c").ok).toBe(false);
  });
});

describe("telling visitors apart", () => {
  it("uses the first forwarded address", () => {
    expect(clientKey(new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }))).toBe("203.0.113.7");
  });

  it("falls back to x-real-ip, then to one shared key", () => {
    expect(clientKey(new Headers({ "x-real-ip": "2001:db8::1" }))).toBe("2001:db8::1");
    expect(clientKey(new Headers())).toBe("unknown");
  });

  it("ignores anything that doesn't look like an address", () => {
    expect(clientKey(new Headers({ "x-forwarded-for": "<script>" }))).toBe("unknown");
  });
});
