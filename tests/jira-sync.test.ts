import { describe, expect, it } from "vitest";
import { demoConfig, demoSnapshot } from "@/demo";
import { createJiraHttp } from "@/jira/http";
import { CACHE_MS, createSync, FULL_RELOAD_MS, MIN_REFRESH_GAP_MS, RETRY_AFTER_FAILURE_MS, staleMessage } from "@/jira/sync";
import { createFakeJira, toRawIssue } from "./helpers/fake-jira";

function setup() {
  let clock = Date.parse("2026-12-17T12:00:00Z");
  const now = () => new Date(clock);
  const issues = demoSnapshot.items.map((item, i) => toRawIssue({ ...item, updated: "2026-12-17T10:00:00.000Z" }, i));
  let down: number | null = null;
  const jira = createFakeJira({ issues, now, intercept: () => (down ? new Response("", { status: down }) : undefined) });
  const http = createJiraHttp({ site: "https://example.atlassian.net", email: "a", token: "b", fetch: jira.fetch, sleep: async () => {}, maxTries: 1 });
  const sync = createSync({ http, config: demoConfig(), now });
  return {
    sync,
    jira,
    issues,
    advance: (ms: number) => (clock += ms),
    setDown: (status: number | null) => (down = status),
    clockIso: () => new Date(clock).toISOString(),
  };
}

describe("keeping a fresh copy", () => {
  it("reads everything the first time, then reuses it for 5 minutes", async () => {
    const t = setup();
    expect((await t.sync.get()).items).toHaveLength(99);
    const first = t.jira.requests.length;
    t.advance(CACHE_MS - 1000);
    await t.sync.get();
    expect(t.jira.requests.length).toBe(first);
  });

  it("after 5 minutes, fetches only what changed and merges it in", async () => {
    const t = setup();
    await t.sync.get();
    t.advance(CACHE_MS + 1000);
    t.issues[0]!.fields.summary = "Renamed";
    t.issues[0]!.fields.updated = t.clockIso();
    const before = t.jira.requests.length;
    const data = await t.sync.get();
    const search = t.jira.requests.slice(before).find((r) => r.path.endsWith("/search/jql"))!;
    expect(search.query.get("jql")).toMatch(/updated >= -7m/);
    expect(t.jira.requests.slice(before).filter((r) => r.method === "POST")).toHaveLength(1);
    expect(data.items).toHaveLength(99);
    expect(data.items.find((i) => i.key === demoSnapshot.items[0]!.key)!.summary).toBe("Renamed");
  });

  it("reads everything again once a day, dropping items that left the search", async () => {
    const t = setup();
    await t.sync.get();
    t.issues.pop();
    t.advance(FULL_RELOAD_MS);
    const data = await t.sync.get();
    expect(data.items).toHaveLength(98);
  });

  it("shows the last good copy with a note when Jira fails", async () => {
    const t = setup();
    await t.sync.get();
    t.advance(CACHE_MS + 1000);
    t.setDown(503);
    const data = await t.sync.get();
    expect(data.items).toHaveLength(99);
    expect(data.stale).toEqual({ kind: "unavailable", since: "2026-12-17T12:00:00.000Z" });
    expect(staleMessage(data.stale!, "UTC")).toBe("Showing data from 12:00 UTC. Jira didn't answer.");
  });

  it("waits a minute before asking a failing Jira again, then recovers", async () => {
    const t = setup();
    await t.sync.get();
    t.advance(CACHE_MS + 1000);
    t.setDown(429);
    expect((await t.sync.get()).stale?.kind).toBe("rate_limited");
    const count = t.jira.requests.length;
    t.advance(RETRY_AFTER_FAILURE_MS - 1000);
    await t.sync.get();
    expect(t.jira.requests.length).toBe(count);
    t.setDown(null);
    t.advance(2000);
    expect((await t.sync.get()).stale).toBeNull();
  });

  it("explains a wrong token in plain words", () => {
    expect(staleMessage({ kind: "auth", since: "2026-12-17T08:42:00Z" }, "UTC")).toBe(
      "Showing data from 08:42 UTC. Can't reach Jira. Check the token and site in your settings.",
    );
  });

  it("names the time zone, so the time can't be read as the reader's own clock", () => {
    expect(staleMessage({ kind: "unavailable", since: "2026-12-19T21:05:00Z" }, "Asia/Jerusalem")).toBe(
      "Showing data from 23:05 GMT+2. Jira didn't answer.",
    );
  });

  it("passes the error on when there has never been a good read", async () => {
    const t = setup();
    t.setDown(401);
    await expect(t.sync.get()).rejects.toThrow("Check the token and site");
  });

  it("shares one read between visitors who arrive together", async () => {
    const t = setup();
    await Promise.all([t.sync.get(), t.sync.get(), t.sync.get()]);
    expect(t.jira.requests.filter((r) => r.path.endsWith("/field"))).toHaveLength(1);
  });
});

describe("the Refresh button", () => {
  it("reads Jira again before the 5 minutes are up, but not within 30 seconds", async () => {
    const t = setup();
    await t.sync.get();
    const first = t.jira.requests.length;
    t.advance(MIN_REFRESH_GAP_MS - 1000);
    await t.sync.refreshNow();
    expect(t.jira.requests.length).toBe(first);
    t.advance(2000);
    await t.sync.refreshNow();
    expect(t.jira.requests.length).toBeGreaterThan(first);
  });

  it("waits out a Jira failure instead of asking again", async () => {
    const t = setup();
    await t.sync.get();
    t.advance(CACHE_MS + 1000);
    t.setDown(503);
    await t.sync.get();
    const afterFailure = t.jira.requests.length;
    t.advance(MIN_REFRESH_GAP_MS + 1000);
    await t.sync.refreshNow();
    expect(t.jira.requests.length).toBe(afterFailure);
  });
});
