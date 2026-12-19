/**
 * Reads every item Ops Brief needs from Jira, in as few requests as Jira allows.
 *
 * 1. Ask for just the ids that match the search (up to 5,000 per page,
 *    following Jira's page token until the last page).
 * 2. Fetch the details for those ids 100 at a time, asking only for the
 *    fields Ops Brief uses and each item's recent change history (only the
 *    sprint moves in it are kept).
 *
 * Keel's 99 items take 2 requests. A company with 3,000 items takes 31.
 */
import type { OpsBriefConfig } from "../config/schema";
import type { WorkItem } from "../domain/types";
import type { FieldMap } from "./fields";
import { fieldsToRequest } from "./fields";
import type { JiraHttp } from "./http";
import { JiraError } from "./http";
import { normalizeIssue, type RawIssue } from "./normalize";

const ID_PAGE = 5000;
const DETAIL_CHUNK = 100;
const MAX_PAGES = 50;

export interface ReadOptions {
  /** Read only items changed in the last this-many minutes (an incremental refresh). */
  changedWithinMinutes?: number;
}

/** Builds the search from the settings file. Project keys are checked by the settings schema, so they are safe to quote. */
export function buildJql(config: OpsBriefConfig, options: ReadOptions = {}): string {
  if (config.jira.projects.length === 0) {
    throw new Error("The settings file lists no Jira projects. Add your project keys under jira.projects.");
  }
  const projects = config.jira.projects.map((p) => `"${p}"`).join(", ");
  const parts = [
    `project in (${projects})`,
    `(statusCategory != Done OR resolved >= -${config.jira.history_days}d)`,
  ];
  const extra = config.jira.extra_filter.trim();
  if (extra) parts.push(`(${extra})`);
  if (options.changedWithinMinutes !== undefined) {
    parts.push(`updated >= -${Math.max(1, Math.ceil(options.changedWithinMinutes))}m`);
  }
  return `${parts.join(" AND ")} ORDER BY key ASC`;
}

interface IdPage {
  issues?: { id: string }[];
  nextPageToken?: string;
  isLast?: boolean;
}

export async function readIssueIds(http: JiraHttp, jql: string): Promise<string[]> {
  const ids: string[] = [];
  let nextPageToken: string | undefined;
  for (let page = 0; page < MAX_PAGES; page++) {
    const result = await http.get<IdPage>("/rest/api/3/search/jql", {
      jql,
      fields: "id",
      maxResults: ID_PAGE,
      nextPageToken,
    });
    if (!Array.isArray(result.issues)) throw new JiraError("bad_response");
    ids.push(...result.issues.map((i) => i.id));
    nextPageToken = result.nextPageToken;
    if (result.isLast || !nextPageToken) return ids;
  }
  throw new Error(`The search matched more than ${MAX_PAGES * ID_PAGE} items. Narrow it with jira.extra_filter.`);
}

interface BulkResult {
  issues?: RawIssue[];
}

export async function readIssues(http: JiraHttp, ids: string[], fields: string[]): Promise<RawIssue[]> {
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += DETAIL_CHUNK) chunks.push(ids.slice(i, i + DETAIL_CHUNK));
  // The http client keeps at most 4 of these in flight.
  const results = await Promise.all(
    chunks.map((chunk) =>
      // The change history tells work planned at a sprint's start from work added later.
      http.readPost<BulkResult>("/rest/api/3/issue/bulkfetch", { issueIdsOrKeys: chunk, fields, expand: ["changelog"] }),
    ),
  );
  return results.flatMap((r) => {
    if (!Array.isArray(r.issues)) throw new JiraError("bad_response");
    return r.issues;
  });
}

export async function readItems(
  http: JiraHttp,
  config: OpsBriefConfig,
  map: FieldMap,
  options: ReadOptions = {},
): Promise<WorkItem[]> {
  const ids = await readIssueIds(http, buildJql(config, options));
  if (ids.length === 0) return [];
  const raw = await readIssues(http, ids, fieldsToRequest(map));
  return raw.map((issue) => normalizeIssue(issue, map, config));
}
