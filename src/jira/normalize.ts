/**
 * Turns one Jira issue, as the REST API sends it, into a WorkItem.
 *
 * Jira's answer for one issue can run to many kilobytes. Ops Brief keeps
 * only the few facts the rules use and drops the rest straight away, so no
 * names, emails or comments are ever held in memory or the cache.
 */
import type { OpsBriefConfig } from "../config/schema";
import type { ItemLink, SprintRef, StatusCategory, WorkItem } from "../domain/types";
import type { FieldMap } from "./fields";

type Json = Record<string, unknown>;

export interface RawIssue {
  key: string;
  fields: Json;
}

const isObj = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === "string" && v !== "" ? v : null);

/** Jira's three status groups, whatever a company calls its statuses. */
export function categoryOf(status: unknown): StatusCategory {
  const key = isObj(status) && isObj(status.statusCategory) ? status.statusCategory.key : undefined;
  if (key === "done") return "done";
  if (key === "indeterminate") return "in_progress";
  return "todo";
}

/** Reads a field that may hold text, an option, a team or a list of them. */
function textOf(value: unknown): string | null {
  if (Array.isArray(value)) return textOf(value[0]);
  if (isObj(value)) return str(value.name) ?? str(value.value) ?? str(value.title) ?? str(value.displayName);
  return str(value);
}

function teamOf(key: string, fields: Json, map: FieldMap, config: OpsBriefConfig, labels: string[]): string | null {
  let team: string | null = null;
  // One team per project: the project key is the part of the item key before the dash.
  if (config.teams.source === "project") team = key.slice(0, key.lastIndexOf("-")) || null;
  if (config.teams.source === "field" && map.team) team = textOf(fields[map.team]);
  if (config.teams.source === "component") team = textOf(fields.components);
  if (config.teams.source === "label") {
    const prefix = config.teams.label_prefix;
    const label = labels.find((l) => l.startsWith(prefix) && l.length > prefix.length);
    team = label ? label.slice(prefix.length) : null;
  }
  if (team && config.teams.list.length > 0 && !config.teams.list.includes(team)) return null;
  return team;
}

function linksOf(value: unknown): ItemLink[] {
  if (!Array.isArray(value)) return [];
  const links: ItemLink[] = [];
  for (const link of value) {
    if (!isObj(link) || !isObj(link.type)) continue;
    const [other, relation] = isObj(link.inwardIssue)
      ? [link.inwardIssue, str(link.type.inward)]
      : isObj(link.outwardIssue)
        ? [link.outwardIssue, str(link.type.outward)]
        : [null, null];
    const key = other ? str(other.key) : null;
    if (!other || !key || !relation) continue;
    const status = isObj(other.fields) ? other.fields.status : undefined;
    links.push({ relation, key, open: categoryOf(status) !== "done" });
  }
  return links;
}

const SPRINT_ORDER: Record<SprintRef["state"], number> = { active: 0, future: 1, closed: 2 };

/** An item can carry several sprints; the current one is the active sprint, else the next, else the last. */
function sprintOf(value: unknown): SprintRef | null {
  if (!Array.isArray(value)) return null;
  const sprints: SprintRef[] = value.filter(isObj).flatMap((s) => {
    const state = str(s.state)?.toLowerCase();
    const name = str(s.name);
    if (!name || (state !== "active" && state !== "future" && state !== "closed")) return [];
    return [{ name, state, start: str(s.startDate), end: str(s.endDate) }];
  });
  sprints.sort((a, b) => SPRINT_ORDER[a.state] - SPRINT_ORDER[b.state] || (b.end ?? "").localeCompare(a.end ?? ""));
  return sprints[0] ?? null;
}

function dateOnly(value: unknown): string | null {
  const s = str(value);
  return s ? s.slice(0, 10) : null;
}

export function normalizeIssue(raw: RawIssue, map: FieldMap, config: OpsBriefConfig): WorkItem {
  const f = raw.fields;
  const labels = Array.isArray(f.labels) ? f.labels.filter((l): l is string => typeof l === "string") : [];
  const points = map.points ? f[map.points] : null;

  return {
    key: raw.key,
    summary: str(f.summary) ?? "",
    type: textOf(f.issuetype) ?? "Unknown",
    status: textOf(f.status) ?? "Unknown",
    statusCategory: categoryOf(f.status),
    priority: textOf(f.priority),
    labels,
    parent: isObj(f.parent) ? str(f.parent.key) : null,
    team: teamOf(raw.key, f, map, config, labels),
    startDate: map.startDate ? dateOnly(f[map.startDate]) : null,
    dueDate: map.dueDate ? dateOnly(f[map.dueDate]) : null,
    created: str(f.created) ?? "",
    updated: str(f.updated) ?? "",
    statusChangedAt: str(f.statuscategorychangedate),
    resolvedAt: str(f.resolutiondate),
    links: linksOf(f.issuelinks),
    sprint: map.sprint ? sprintOf(f[map.sprint]) : null,
    points: typeof points === "number" ? points : null,
  };
}
