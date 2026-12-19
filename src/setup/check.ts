/**
 * The setup check: one read-only pass that says whether Ops Brief can read
 * your Jira and what it found. Run it with `npm run setup-check`, or open
 * /setup in the app. It changes nothing in Jira.
 *
 * It answers five questions:
 * 1. Can it connect with the token and site you gave?
 * 2. Can the Jira user change anything? (It shouldn't. A view-only user is safest.)
 * 3. How many items and teams did it read?
 * 4. Which fields did it find on your site, by name?
 * 5. Which labels in your settings match nothing, so a rule would never fire?
 */
import type { OpsBriefConfig } from "../config/schema";
import type { WorkItem } from "../domain/types";
import { discoverFields, type FieldMatch } from "../jira/fields";
import { JiraError, type JiraHttp } from "../jira/http";
import { readItems } from "../jira/reader";

/** What "No team" on the setup check counts, shown behind its info icon. */
export const NO_TEAM_HELP = "No team set in Jira, or a team name that isn't in your settings.";

export type CheckLevel = "ok" | "warn" | "fail";

export interface CheckLine {
  level: CheckLevel;
  text: string;
}

export interface SetupReport {
  mode: "demo" | "live";
  level: CheckLevel;
  connection: CheckLine;
  permissions: CheckLine;
  itemCount: number;
  teamCount: number;
  itemsWithoutTeam: number;
  fields: FieldMatch[];
  signals: { name: string; labels: string[]; matches: number }[];
  sprints: CheckLine;
  lines: CheckLine[];
}

/** Permissions a view-only user shouldn't have. */
const WRITE_PERMISSIONS = ["CREATE_ISSUES", "EDIT_ISSUES", "DELETE_ISSUES", "TRANSITION_ISSUES", "ADD_COMMENTS", "ASSIGN_ISSUES"];

function worst(levels: CheckLevel[]): CheckLevel {
  return levels.includes("fail") ? "fail" : levels.includes("warn") ? "warn" : "ok";
}

/** The part of the check that works on any list of items, live or demo. */
export function analyzeItems(items: WorkItem[], config: OpsBriefConfig) {
  const teams = new Set(items.map((i) => i.team).filter((t): t is string => Boolean(t)));
  const hasLabel = (wanted: string[]) => items.filter((i) => i.labels.some((l) => wanted.includes(l))).length;
  const s = config.signals;
  const signals = [
    { name: "Escalation", labels: s.escalation.labels },
    { name: "Blocked", labels: s.blocked.labels },
    { name: "Cross-team", labels: s.cross_team.labels },
    { name: "Decision needed", labels: s.decision_needed.labels },
    { name: "Customer impact", labels: s.customer_impact.labels },
  ].map((sig) => ({ ...sig, matches: hasLabel(sig.labels) }));

  let sprints: CheckLine;
  const usesLabels =
    config.sprints.source === "labels" || (config.sprints.source === "auto" && !items.some((i) => i.sprint || (i.sprints?.length ?? 0) > 0));
  if (usesLabels) {
    const prefix = config.sprints.label_prefix;
    const found = new Set(items.flatMap((i) => i.labels.filter((l) => l.startsWith(prefix))));
    const dated = new Set(config.sprints.dates.map((d) => d.label));
    const missing = [...found].filter((l) => !dated.has(l)).sort();
    sprints =
      found.size === 0
        ? { level: "warn", text: `No items carry a sprint label starting "${prefix}", and no Jira sprints were found.` }
        : missing.length > 0
          ? { level: "warn", text: `Sprint labels with no dates in the settings file: ${missing.join(", ")}.` }
          : { level: "ok", text: `Sprints come from labels: ${found.size} sprint labels, all with dates.` };
  } else {
    // Told apart by Jira's sprint id: two teams can each have a "Sprint 24".
    const ids = new Set(items.flatMap((i) => (i.sprints ?? (i.sprint ? [i.sprint] : [])).map((s) => s.id)));
    sprints = { level: "ok", text: `Sprints come from Jira: ${ids.size} sprints found on items.` };
  }

  return {
    itemCount: items.length,
    teamCount: teams.size,
    itemsWithoutTeam: items.filter((i) => !i.team).length,
    signals,
    sprints,
  };
}

function summarize(
  mode: "demo" | "live",
  connection: CheckLine,
  permissions: CheckLine,
  fields: FieldMatch[],
  analysis: ReturnType<typeof analyzeItems>,
): SetupReport {
  const lines: CheckLine[] = [connection, permissions];
  lines.push(
    analysis.itemCount > 0
      ? { level: "ok", text: `Read ${analysis.itemCount} items across ${analysis.teamCount} ${analysis.teamCount === 1 ? "team" : "teams"}.` }
      : { level: "fail", text: "The search matched no items. Check jira.projects and jira.extra_filter." },
  );
  if (analysis.itemCount > 0 && analysis.itemsWithoutTeam === analysis.itemCount) {
    lines.push({
      level: "warn",
      text: `None of the ${analysis.itemCount} items has a team, so the Teams screen will be empty. If your teams aren't kept where teams.source says, set it to component, label or project (one team per project) in the settings file.`,
    });
  } else if (analysis.itemsWithoutTeam > 0) {
    lines.push({ level: "warn", text: `${analysis.itemsWithoutTeam} items have no team (none set in Jira, or a name not in teams.list), so they won't show under any team.` });
  }
  for (const f of fields) {
    if (f.id) lines.push({ level: "ok", text: `Found the ${f.wanted} field ("${f.name}").` });
    else if (f.optional) lines.push({ level: "warn", text: `No ${f.wanted} field found (looked for "${f.name}"). It's optional with your settings, so Ops Brief works without it.` });
    else lines.push({ level: "fail", text: `Couldn't find a field named "${f.name}" for ${f.wanted}.` });
  }
  lines.push(analysis.sprints);
  const unused = analysis.signals.filter((sig) => sig.matches === 0 && sig.labels.length > 0);
  if (unused.length === 1) {
    const [sig] = unused;
    lines.push({ level: "warn", text: `No items carry the ${sig!.name} labels (${sig!.labels.join(", ")}), so that rule won't fire yet.` });
  } else if (unused.length > 1) {
    const list = unused.map((sig) => `${sig.name} (${sig.labels.join(", ")})`).join("; ");
    lines.push({ level: "warn", text: `No items carry these labels yet, so those rules won't fire until someone adds them in Jira: ${list}.` });
  }
  return {
    mode,
    level: worst(lines.map((l) => l.level)),
    connection,
    permissions,
    fields,
    lines,
    ...analysis,
  };
}

/** Demo mode: the same report, run on the saved snapshot. */
export function checkDemo(items: WorkItem[], config: OpsBriefConfig): SetupReport {
  return summarize(
    "demo",
    { level: "ok", text: "Demo mode: reading the saved Keel snapshot, not Jira." },
    { level: "ok", text: "Demo mode never connects to Jira, so nothing can be changed." },
    [],
    analyzeItems(items, config),
  );
}

interface PermissionsAnswer {
  permissions?: Record<string, { havePermission?: boolean }>;
}

export async function checkLive(http: JiraHttp, config: OpsBriefConfig): Promise<SetupReport> {
  const empty = analyzeItems([], config);
  try {
    await http.get("/rest/api/3/myself");
  } catch (err) {
    const text = err instanceof JiraError ? err.message : "Can't reach Jira. Check the site address in your settings.";
    return { ...summarize("live", { level: "fail", text }, { level: "warn", text: "Not checked, because the connection failed." }, [], empty), level: "fail" };
  }
  const connection: CheckLine = { level: "ok", text: `Connected to ${config.jira.site}.` };

  let permissions: CheckLine;
  try {
    const canWrite = new Set<string>();
    for (const projectKey of config.jira.projects) {
      const answer = await http.get<PermissionsAnswer>("/rest/api/3/mypermissions", {
        projectKey,
        permissions: WRITE_PERMISSIONS.join(","),
      });
      for (const [name, p] of Object.entries(answer.permissions ?? {})) if (p.havePermission) canWrite.add(name);
    }
    permissions =
      canWrite.size === 0
        ? { level: "ok", text: "The Jira user can only view. Good." }
        : {
            level: "warn",
            text: `The Jira user can change items (${[...canWrite].sort().join(", ")}). Ops Brief never does, but a view-only user is safer.`,
          };
  } catch {
    permissions = { level: "warn", text: "Couldn't check what the Jira user is allowed to change." };
  }

  try {
    const { map, matches } = await discoverFields(http, config);
    const items = await readItems(http, config, map);
    return summarize("live", connection, permissions, matches, analyzeItems(items, config));
  } catch (err) {
    const text = err instanceof Error ? err.message : "Reading items failed.";
    return { ...summarize("live", connection, permissions, [], empty), lines: [connection, permissions, { level: "fail", text }], level: "fail" };
  }
}
