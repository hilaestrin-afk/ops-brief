import { describe, expect, it } from "vitest";
import { parseConfig } from "@/config/load";
import { demoConfig, demoSnapshot } from "@/demo";
import { mapFields } from "@/jira/fields";
import { createJiraHttp } from "@/jira/http";
import { buildJql, readItems } from "@/jira/reader";
import { createFakeJira, KEEL_FIELDS, toRawIssue } from "./helpers/fake-jira";

const site = "https://example.atlassian.net";
const client = (fetch: typeof globalThis.fetch) => createJiraHttp({ site, email: "a", token: "b", fetch, sleep: async () => {} });

describe("the search Ops Brief sends", () => {
  it("reads the projects in the settings, open items plus recently finished ones", () => {
    expect(buildJql(demoConfig())).toBe(
      'project in ("KAN") AND (statusCategory != Done OR resolved >= -90d) AND (key not in (KAN-1, KAN-2, KAN-3)) ORDER BY key ASC',
    );
  });

  it("adds a changed-since clause for a refresh", () => {
    expect(buildJql(demoConfig(), { changedWithinMinutes: 6.2 })).toContain("updated >= -7m");
  });

  it("refuses to run with no projects", () => {
    expect(() => buildJql(parseConfig("title: x"))).toThrow(/no Jira projects/);
  });
});

describe("reading Keel", () => {
  const issues = demoSnapshot.items.map(toRawIssue);
  const config = demoConfig();
  const { map } = mapFields(KEEL_FIELDS, config);

  it("reads all 99 items in 2 requests and maps them back exactly", async () => {
    const jira = createFakeJira({ issues });
    const items = await readItems(client(jira.fetch), config, map);
    expect(jira.requests).toHaveLength(2);
    expect(items).toHaveLength(99);
    const byKey = new Map(items.map((i) => [i.key, i]));
    for (const original of demoSnapshot.items) {
      const read = byKey.get(original.key)!;
      expect(read.team).toBe(original.team);
      expect(read.statusCategory).toBe(original.statusCategory);
      expect(read.labels).toEqual(original.labels);
      expect(read.dueDate).toBe(original.dueDate);
      expect(read.startDate).toBe(original.startDate);
      expect(read.parent).toBe(original.parent);
    }
    expect(new Set(items.map((i) => i.team)).size).toBe(12);
  });

  it("asks only for the fields it uses", async () => {
    const jira = createFakeJira({ issues });
    await readItems(client(jira.fetch), config, map);
    const bulk = jira.requests.find((r) => r.method === "POST")!;
    const fields = (bulk.body as { fields: string[] }).fields;
    expect(fields).toContain("customfield_10001");
    expect(fields).not.toContain("description");
    expect(fields).not.toContain("assignee");
    expect(fields).not.toContain("comment");
    // The change history, to tell work planned at a sprint's start from work added later.
    expect((bulk.body as { expand?: string[] }).expand).toEqual(["changelog"]);
  });

  it("follows page tokens to the last page and fetches details 100 at a time", async () => {
    const many = Array.from({ length: 250 }, (_, n) => toRawIssue({ ...demoSnapshot.items[n % 99]!, key: `KAN-${1000 + n}` }, n));
    const jira = createFakeJira({ issues: many, pageSize: 100 });
    const items = await readItems(client(jira.fetch), config, map);
    expect(items).toHaveLength(250);
    expect(jira.requests.filter((r) => r.path.endsWith("/search/jql"))).toHaveLength(3);
    const bulk = jira.requests.filter((r) => r.method === "POST");
    expect(bulk.map((r) => (r.body as { issueIdsOrKeys: string[] }).issueIdsOrKeys.length)).toEqual([100, 100, 50]);
  });

  it("sends no detail request when nothing matches", async () => {
    const jira = createFakeJira({ issues: [] });
    expect(await readItems(client(jira.fetch), config, map)).toEqual([]);
    expect(jira.requests).toHaveLength(1);
  });
});
