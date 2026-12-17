/**
 * A pretend Jira Cloud for tests. It answers the same REST paths, in the same
 * shapes, as the real one, and records every request so tests can check that
 * Ops Brief only ever reads.
 */
import type { WorkItem } from "@/domain/types";

export interface RecordedRequest {
  method: string;
  path: string;
  query: URLSearchParams;
  body: unknown;
  authorization: string | null;
}

const CATEGORY = { todo: "new", in_progress: "indeterminate", done: "done" } as const;

export const KEEL_FIELDS = [
  { id: "summary", name: "Summary", custom: false, schema: { type: "string", system: "summary" } },
  { id: "duedate", name: "Due date", custom: false, schema: { type: "date", system: "duedate" } },
  { id: "labels", name: "Labels", custom: false, schema: { type: "array", system: "labels" } },
  {
    id: "customfield_10001",
    name: "Team",
    custom: true,
    schema: { type: "team", custom: "com.atlassian.jira.plugin.system.customfieldtypes:atlassian-team" },
  },
  { id: "customfield_10015", name: "Start date", custom: true, schema: { type: "date", custom: "com.atlassian.jira.plugin.system.customfieldtypes:datepicker" } },
  { id: "customfield_10020", name: "Sprint", custom: true, schema: { type: "array", custom: "com.pyxis.greenhopper.jira:gh-sprint" } },
  { id: "customfield_10016", name: "Story point estimate", custom: true, schema: { type: "number", custom: "com.pyxis.greenhopper.jira:jsw-story-points" } },
];

/** Turns a WorkItem back into the shape Jira's REST API sends, with Keel's field ids. */
export function toRawIssue(item: WorkItem, index: number) {
  return {
    id: String(10000 + index),
    key: item.key,
    fields: {
      summary: item.summary,
      issuetype: { name: item.type },
      status: { name: item.status, statusCategory: { key: CATEGORY[item.statusCategory] } },
      priority: item.priority ? { name: item.priority } : null,
      labels: item.labels,
      parent: item.parent ? { key: item.parent } : undefined,
      components: [],
      created: item.created,
      updated: item.updated,
      resolutiondate: item.resolvedAt,
      statuscategorychangedate: item.statusChangedAt,
      issuelinks: [],
      customfield_10001: item.team ? { id: `team-${index}`, name: item.team } : null,
      customfield_10015: item.startDate,
      duedate: item.dueDate,
      customfield_10020: null,
      customfield_10016: null,
    },
  };
}

export interface FakeJiraOptions {
  issues: ReturnType<typeof toRawIssue>[];
  fields?: unknown[];
  /** Permissions the Jira user has. Defaults to view-only. */
  can?: string[];
  /** Ids per search page; small values test paging. */
  pageSize?: number;
  /** Used to answer "updated >= -Nm". */
  now?: () => Date;
  /** Return a Response here to override the normal answer (e.g. 429 or 401). */
  intercept?: (req: RecordedRequest) => Response | undefined;
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

export function createFakeJira(options: FakeJiraOptions) {
  const requests: RecordedRequest[] = [];
  const now = options.now ?? (() => new Date());

  const fetch = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const method = (init?.method ?? "GET").toUpperCase();
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
    const headers = new Headers(init?.headers);
    const req: RecordedRequest = { method, path: url.pathname, query: url.searchParams, body, authorization: headers.get("Authorization") };
    requests.push(req);

    const override = options.intercept?.(req);
    if (override) return override;

    if (method === "GET" && url.pathname === "/rest/api/3/myself") return json({ accountId: "abc", displayName: "Ops Brief reader" });
    if (method === "GET" && url.pathname === "/rest/api/3/field") return json(options.fields ?? KEEL_FIELDS);
    if (method === "GET" && url.pathname === "/rest/api/3/mypermissions") {
      const wanted = (url.searchParams.get("permissions") ?? "").split(",");
      return json({ permissions: Object.fromEntries(wanted.map((p) => [p, { key: p, havePermission: (options.can ?? []).includes(p) }])) });
    }
    if (method === "GET" && url.pathname === "/rest/api/3/search/jql") {
      const jql = url.searchParams.get("jql") ?? "";
      const since = /updated >= -(\d+)m/.exec(jql);
      let matching = options.issues;
      if (since) {
        const cutoff = now().getTime() - Number(since[1]) * 60_000;
        matching = matching.filter((i) => Date.parse(i.fields.updated) >= cutoff);
      }
      const size = Math.min(options.pageSize ?? 5000, Number(url.searchParams.get("maxResults") ?? 50));
      const start = Number(url.searchParams.get("nextPageToken") ?? 0);
      const page = matching.slice(start, start + size);
      const isLast = start + size >= matching.length;
      return json({ issues: page.map((i) => ({ id: i.id })), isLast, ...(isLast ? {} : { nextPageToken: String(start + size) }) });
    }
    if (method === "POST" && url.pathname === "/rest/api/3/issue/bulkfetch") {
      const ids = new Set((body as { issueIdsOrKeys: string[] }).issueIdsOrKeys);
      return json({ issues: options.issues.filter((i) => ids.has(i.id) || ids.has(i.key)), issueErrors: [] });
    }
    return json({ errorMessages: ["Not found"] }, 404);
  };

  return { fetch: fetch as typeof globalThis.fetch, requests };
}
