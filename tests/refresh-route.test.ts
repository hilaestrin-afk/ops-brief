/** The Refresh button's endpoint. Demo mode, so Jira is never called. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

async function freshRoute() {
  vi.resetModules();
  return import("@/app/api/refresh/route");
}

function press(headers: Record<string, string> = {}) {
  return new NextRequest("https://brief.example/api/refresh", {
    method: "POST",
    headers: { "sec-fetch-site": "same-origin", "x-forwarded-for": "203.0.113.9", ...headers },
  });
}

describe("POST /api/refresh", () => {
  beforeEach(() => {
    vi.stubEnv("JIRA_EMAIL", "");
    vi.stubEnv("JIRA_API_TOKEN", "");
  });

  it("sends the visitor back to the brief", async () => {
    const { POST } = await freshRoute();
    const response = await POST(press());
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("https://brief.example/?refresh=done");
  });

  it("refuses a press sent from another site", async () => {
    const { POST } = await freshRoute();
    const response = await POST(press({ "sec-fetch-site": "cross-site" }));
    expect(response.status).toBe(403);
  });

  it("allows 3 presses a minute per visitor, then says to wait", async () => {
    const { POST } = await freshRoute();
    for (let i = 0; i < 3; i++) expect((await POST(press())).headers.get("location")).toContain("refresh=done");
    const limited = await POST(press());
    expect(limited.headers.get("location")).toContain("refresh=limited");
    expect(Number(limited.headers.get("retry-after"))).toBeGreaterThan(0);
  });

  it("allows 10 presses a minute from everyone together", async () => {
    const { POST } = await freshRoute();
    for (let i = 0; i < 10; i++) await POST(press({ "x-forwarded-for": `198.51.100.${i}` }));
    const limited = await POST(press({ "x-forwarded-for": "198.51.100.200" }));
    expect(limited.headers.get("location")).toContain("refresh=limited");
  });

  it("answers GET with 405", async () => {
    const { GET } = await freshRoute();
    expect(GET().status).toBe(405);
  });
});
