import { describe, expect, it } from "vitest";
import nextConfig from "../next.config";
import { API_CSP, buildCsp, newNonce } from "@/security/csp";

describe("the page's content security policy", () => {
  it("allows only scripts and styles that carry this visit's nonce", () => {
    const csp = buildCsp("abc123", { dev: false });
    expect(csp).toContain("script-src 'self' 'nonce-abc123' 'strict-dynamic'");
    expect(csp).toContain("style-src 'self' 'nonce-abc123'");
    expect(csp).not.toContain("unsafe-inline");
    expect(csp).not.toContain("unsafe-eval");
  });

  it("blocks framing, plugins and other sites", () => {
    const csp = buildCsp("n", { dev: false });
    for (const part of ["default-src 'self'", "connect-src 'self'", "frame-ancestors 'none'", "object-src 'none'", "base-uri 'self'", "form-action 'self'"]) {
      expect(csp).toContain(part);
    }
  });

  it("makes a new, random nonce each time", () => {
    const a = newNonce();
    expect(a).not.toBe(newNonce());
    expect(Buffer.from(a, "base64")).toHaveLength(16);
  });
});

describe("headers on every response", () => {
  it("sets the safe defaults everywhere and locks the API down", async () => {
    const rules = await nextConfig.headers!();
    const all = rules.find((r) => r.source === "/:path*")!;
    const names = Object.fromEntries(all.headers.map((h) => [h.key, h.value]));
    expect(names["X-Content-Type-Options"]).toBe("nosniff");
    expect(names["X-Frame-Options"]).toBe("DENY");
    expect(names["Referrer-Policy"]).toBe("no-referrer");
    expect(names["Strict-Transport-Security"]).toContain("max-age=");

    const api = rules.find((r) => r.source === "/api/:path*")!;
    const apiHeaders = Object.fromEntries(api.headers.map((h) => [h.key, h.value]));
    expect(apiHeaders["Content-Security-Policy"]).toBe(API_CSP);
    expect(apiHeaders["Cache-Control"]).toBe("no-store");
  });
});

describe("the page checkpoint", () => {
  it("answers anything but GET and HEAD on a page with a plain 405", async () => {
    const { NextRequest } = await import("next/server");
    const { proxy } = await import("@/proxy");
    for (const method of ["POST", "PUT", "DELETE", "OPTIONS"]) {
      const res = proxy(new NextRequest("https://ops.example/teams", { method }));
      expect(res.status).toBe(405);
      expect(res.headers.get("Allow")).toBe("GET, HEAD");
    }
    const ok = proxy(new NextRequest("https://ops.example/teams"));
    expect(ok.status).toBe(200);
    expect(ok.headers.get("Content-Security-Policy")).toContain("frame-ancestors 'none'");
  });
});
