/**
 * Ops Brief must never change anything in Jira. These tests fail if anyone
 * adds a request that could write.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { demoConfig, demoSnapshot } from "@/demo";
import { createJiraHttp, READ_ONLY_POST_PATHS } from "@/jira/http";
import { createSync } from "@/jira/sync";
import { checkLive } from "@/setup/check";
import { createFakeJira, toRawIssue } from "./helpers/fake-jira";

const ROOT = path.resolve(import.meta.dirname, "..");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return sourceFiles(full);
    return /\.(ts|tsx|mts)$/.test(name) ? [full] : [];
  });
}

describe("read-only guard", () => {
  const files = [...sourceFiles(path.join(ROOT, "src")), ...sourceFiles(path.join(ROOT, "scripts"))];

  it("has no code that sends PUT, PATCH or DELETE", () => {
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      expect(text, file).not.toMatch(/["'`](PUT|PATCH|DELETE)["'`]/);
    }
  });

  it("only the Jira client calls fetch", () => {
    for (const file of files) {
      if (file.endsWith(path.join("jira", "http.ts"))) continue;
      expect(readFileSync(file, "utf8"), file).not.toMatch(/\bfetch\s*\(/);
    }
  });

  it("allows exactly one POST, and it only reads", () => {
    expect(READ_ONLY_POST_PATHS).toEqual(["/rest/api/3/issue/bulkfetch"]);
    const client = createJiraHttp({ site: "https://example.atlassian.net", email: "a", token: "b", fetch: (async () => new Response("{}")) as typeof fetch });
    expect(() => client.readPost("/rest/api/3/issue", {})).toThrow(/only reads/);
    expect(() => client.readPost("/rest/api/3/issue/KAN-1/transitions", {})).toThrow(/only reads/);
  });

  it("a full setup check and refresh send only GETs and the read-only POST", async () => {
    const jira = createFakeJira({ issues: demoSnapshot.items.map(toRawIssue) });
    const config = demoConfig();
    const http = createJiraHttp({ site: "https://example.atlassian.net", email: "a", token: "b", fetch: jira.fetch, sleep: async () => {} });
    await checkLive(http, config);
    await createSync({ http, config }).get();
    expect(jira.requests.length).toBeGreaterThan(0);
    for (const req of jira.requests) {
      const allowed = req.method === "GET" || (req.method === "POST" && READ_ONLY_POST_PATHS.includes(req.path));
      expect(allowed, `${req.method} ${req.path}`).toBe(true);
    }
  });
});
