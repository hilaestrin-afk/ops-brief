/**
 * Turns one Jira issue, as the REST API sends it, into a WorkItem.
 *
 * Jira's answer for one issue can run to many kilobytes. Ops Brief keeps
 * only the few facts the rules use and drops the rest straight away, so no
 * names, emails or comments are ever held in memory or the cache.
 */
import type { OpsBriefConfig } from "../config/schema";
import type { ItemLink, SprintChange, SprintRef, StatusCategory, WorkItem } from "../domain/types";
import type { FieldMap } from "./fields";

type Json = Record<string, unknown>;

export interface RawIssue {
  key: string;
  fields: Json;
  /** Jira's change history, when it was asked for (newest first, and only the most recent changes). */
  changelog?: unknown;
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

/** Every sprint Jira lists on the item, each with its own id. */
function sprintsOf(value: unknown): SprintRef[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isObj).flatMap((s) => {
    const state = str(s.state)?.toLowerCase();
    const name = str(s.name);
    const id = typeof s.id === "number" ? String(s.id) : str(s.id);
    if (!id || !name || (state !== "active" && state !== "future" && state !== "closed")) return [];
    return [{ id, name, state, start: str(s.startDate), end: str(s.endDate) }];
  });
}

/** The item's current sprint: the active one, else the next, else the last. */
function currentSprint(sprints: SprintRef[]): SprintRef | null {
  const sorted = [...sprints].sort(
    (a, b) => SPRINT_ORDER[a.state] - SPRINT_ORDER[b.state] || (b.end ?? "").localeCompare(a.end ?? ""),
  );
  return sorted[0] ?? null;
}

const splitIds = (v: unknown) => (str(v) ?? "").split(",").map((x) => x.trim()).filter(Boolean);
const splitLabels = (v: unknown, prefix: string) =>
  (str(v) ?? "").split(/\s+/).map((x) => x.toLowerCase()).filter((x) => x.startsWith(prefix) && x.length > prefix.length);

/**
 * Keeps only the sprint moves from Jira's change history: when the item joined
 * or left a Jira sprint, or gained or lost a sprint label. Who made the change
 * and every other field are dropped straight away.
 */
function sprintHistoryOf(
  changelog: unknown,
  created: string,
  sprintField: string | null,
  labelPrefix: string,
): { changes: SprintChange[]; from: string | null } {
  if (!isObj(changelog) || !Array.isArray(changelog.histories)) return { changes: [], from: null };
  const histories = changelog.histories.filter(isObj);
  const changes: SprintChange[] = [];
  for (const h of histories) {
    const at = str(h.created);
    if (!at || !Array.isArray(h.items)) continue;
    for (const change of h.items.filter(isObj)) {
      const isSprint = (sprintField && change.fieldId === sprintField) || change.field === "Sprint";
      if (isSprint) changes.push({ at, kind: "jira", from: splitIds(change.from), to: splitIds(change.to) });
      if (change.field === "labels" || change.fieldId === "labels") {
        const from = splitLabels(change.fromString, labelPrefix);
        const to = splitLabels(change.toString, labelPrefix);
        if (from.join(" ") !== to.join(" ")) changes.push({ at, kind: "label", from, to });
      }
    }
  }
  changes.sort((a, b) => a.at.localeCompare(b.at));
  const total = typeof changelog.total === "number" ? changelog.total : histories.length;
  const oldest = histories.map((h) => str(h.created)).filter((d): d is string => !!d).sort()[0];
  // With every change in hand the history runs from the item's creation;
  // otherwise only from the oldest change Jira sent.
  const from = histories.length >= total ? created : (oldest ?? null);
  return { changes, from };
}

function dateOnly(value: unknown): string | null {
  const s = str(value);
  return s ? s.slice(0, 10) : null;
}

export function normalizeIssue(raw: RawIssue, map: FieldMap, config: OpsBriefConfig): WorkItem {
  const f = raw.fields;
  const labels = Array.isArray(f.labels) ? f.labels.filter((l): l is string => typeof l === "string") : [];
  const points = map.points ? f[map.points] : null;
  const sprints = map.sprint ? sprintsOf(f[map.sprint]) : [];
  const created = str(f.created) ?? "";
  const history = sprintHistoryOf(raw.changelog, created, map.sprint, config.sprints.label_prefix.toLowerCase());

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
    created,
    updated: str(f.updated) ?? "",
    statusChangedAt: str(f.statuscategorychangedate),
    resolvedAt: str(f.resolutiondate),
    links: linksOf(f.issuelinks),
    sprint: currentSprint(sprints),
    sprints,
    sprintChanges: history.changes,
    historyFrom: history.from,
    points: typeof points === "number" ? points : null,
  };
}
