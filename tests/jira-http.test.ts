import { describe, expect, it, vi } from "vitest";
import { createJiraHttp, JiraError } from "@/jira/http";

const SITE = "https://example.atlassian.net";
const TOKEN = "tok_SECRET_123";
const EMAIL = "reader@example.com";

function http(fetch: typeof globalThis.fetch, extra: Partial<Parameters<typeof createJiraHttp>[0]> = {}) {
  const sleep = vi.fn(async (ms: number) => void ms);
  const client = createJiraHttp({ site: SITE, email: EMAIL, token: TOKEN, fetch, sleep, random: () => 0, ...extra });
  return { client, sleep };
}

const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });

describe("Jira http client", () => {
  it("sends Basic auth and asks for JSON", async () => {
    const fetch = vi.fn<(u: string | URL | Request, i?: RequestInit) => Promise<Response>>(async () => ok({ ok: true }));
    const { client } = http(fetch as unknown as typeof globalThis.fetch);
    await client.get("/rest/api/3/myself");
    const init = fetch.mock.calls[0]![1]!;
    expect(init.method).toBe("GET");
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBe("Basic " + Buffer.from(`${EMAIL}:${TOKEN}`).toString("base64"));
    expect(init.redirect).toBe("error");
  });

  it("waits as long as Retry-After asks on 429, then succeeds", async () => {
    let calls = 0;
    const fetch = (async () => (++calls === 1 ? new Response("", { status: 429, headers: { "Retry-After": "7" } }) : ok({ done: 1 }))) as typeof globalThis.fetch;
    const { client, sleep } = http(fetch);
    await expect(client.get("/rest/api/3/field")).resolves.toEqual({ done: 1 });
    expect(sleep).toHaveBeenCalledTimes(1);
    expect(sleep.mock.calls[0]![0]).toBeGreaterThanOrEqual(7000);
  });

  it("doubles the wait and gives up after 4 tries with a plain message", async () => {
    const fetch = (async () => new Response("", { status: 429 })) as typeof globalThis.fetch;
    const { client, sleep } = http(fetch);
    const err = await client.get("/rest/api/3/field").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(JiraError);
    expect((err as JiraError).kind).toBe("rate_limited");
    expect((err as JiraError).message).toBe("Jira asked us to slow down. Trying again shortly.");
    expect(sleep.mock.calls.map((c) => c[0])).toEqual([1000, 2000, 4000]);
  });

  it("retries a network failure, then reports it without details", async () => {
    const fetch = (async () => {
      throw new TypeError(`connect failed for ${EMAIL}:${TOKEN}`);
    }) as typeof globalThis.fetch;
    const { client } = http(fetch);
    const err = (await client.get("/rest/api/3/myself").catch((e: unknown) => e)) as JiraError;
    expect(err.kind).toBe("network");
    expect(err.message).not.toContain(TOKEN);
    expect(err.message).not.toContain(EMAIL);
  });

  it("never puts the token or email in an error, whatever Jira says", async () => {
    for (const status of [400, 401, 403, 404, 500]) {
      const fetch = (async () => new Response(`bad token ${TOKEN} for ${EMAIL}`, { status })) as typeof globalThis.fetch;
      const { client } = http(fetch, { maxTries: 1 });
      const err = (await client.get("/rest/api/3/myself").catch((e: unknown) => e)) as JiraError;
      expect(err).toBeInstanceOf(JiraError);
      const shown = `${err.message} ${String(err)} ${JSON.stringify(err)} ${err.stack ?? ""}`;
      expect(shown).not.toContain(TOKEN);
      expect(shown).not.toContain(EMAIL);
      expect(shown).not.toContain(Buffer.from(`${EMAIL}:${TOKEN}`).toString("base64"));
    }
  });

  it("says to check the token and site on 401", async () => {
    const { client } = http((async () => new Response("", { status: 401 })) as typeof globalThis.fetch);
    await expect(client.get("/rest/api/3/myself")).rejects.toThrow("Can't reach Jira. Check the token and site in your settings.");
  });

  it("runs at most 4 requests at once", async () => {
    let running = 0;
    let peak = 0;
    const fetch = (async () => {
      running++;
      peak = Math.max(peak, running);
      await new Promise((r) => setTimeout(r, 5));
      running--;
      return ok({});
    }) as typeof globalThis.fetch;
    const { client } = http(fetch);
    await Promise.all(Array.from({ length: 12 }, () => client.get("/rest/api/3/field")));
    expect(peak).toBe(4);
  });

  it("refuses anything outside Jira's REST API", async () => {
    const { client } = http((async () => ok({})) as typeof globalThis.fetch);
    expect(() => client.get("/secure/admin")).toThrow(/only calls Jira's REST API/);
    expect(() => client.get("/rest/api/3/../../admin")).toThrow(/only calls Jira's REST API/);
  });

  it("refuses an http:// site", () => {
    expect(() => createJiraHttp({ site: "http://example.atlassian.net", email: EMAIL, token: TOKEN })).toThrow(/https/);
  });
});
