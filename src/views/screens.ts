/**
 * Turns the rules' output into what the Teams, OKRs, Rollouts and Decisions
 * screens show. Kept apart from the pages so it can be tested without a
 * browser: the pages only lay this out. Every row says why it's there.
 */
import type { OpsBriefConfig } from "../config/schema";
import type { WorkItem } from "../domain/types";
import { statusStyles, type FlagLevel } from "../design/status";
import type { RulesResult } from "../rules";
import { plural, shortDate } from "../rules/dates";
import { NO_TEAM } from "../rules/brief";
import { MISSING_ESTIMATE_POINTS } from "../rules/estimates";
import type { TeamSprintHealth } from "../rules/sprint-health";
import { jiraUrl } from "./open-issues";

export interface Badge {
  mark: string;
  word: string;
  tone: string;
}

function badge(level: FlagLevel): Badge {
  const s = statusStyles[level];
  return { mark: s.mark, word: s.word, tone: s.tone };
}

export interface ItemRef {
  key: string;
  summary: string;
  team: string;
  url: string | null;
}

function ref(item: WorkItem, site: string | undefined): ItemRef {
  return { key: item.key, summary: item.summary, team: item.team ?? NO_TEAM, url: jiraUrl(site, item.key) };
}

/** A bar of work done, with a tick for the share of time passed. */
export interface ProgressBar {
  donePct: number;
  timePct: number;
  /** The one bar on the screen to notice, drawn in lime. */
  notice: boolean;
}

const round = (n: number) => Math.round(Math.min(Math.max(n, 0), 100));

// ---------------------------------------------------------------- Teams

export interface TeamRow {
  team: string;
  badge: Badge;
  sprint: string | null;
  numbers: string | null;
  bar: ProgressBar | null;
  reason: string;
  /** Finished sprints, oldest first, e.g. "sprint-1: 7 of 10 planned finished (70%)". */
  closed: string[];
  /** How many of the team's items are on the Open issues brief. */
  flagged: number;
}

export interface TeamsView {
  headline: string;
  subline: string;
  /** Said on screen when finished sprints are judged on what they list now, not on their history. */
  scopeNote: string | null;
  rows: TeamRow[];
}

/** Shown when `sprints.scope_at_start: listed`, so nobody takes those numbers for history-based ones. */
export const LISTED_SCOPE_NOTE =
  "In this demo, a finished sprint's plan is the work the sprint lists now. Its items were made during Sprint 1, so their history can't show what was planned at the start. A real team's plan comes from each item's Jira history.";

/** "sprint-1: 7 of 10 planned finished (70%), 2 added later". */
function closedText(x: TeamSprintHealth["closed"][number]): string {
  const added = x.added > 0 ? `, ${x.added} added later` : "";
  return `${x.sprint}: ${x.finished} of ${x.committed} planned finished (${Math.round(x.finishedPct)}%)${added}`;
}

/** One sentence on how much of a number rests on the missing-estimate rule, or "". */
export function estimatesNote(missing: number, itemCount: number, what: string): string {
  if (missing === 0) return "";
  return ` ${missing} of ${plural(itemCount, what)} ${missing === 1 ? "has" : "have"} no estimate, and each counts as ${MISSING_ESTIMATE_POINTS} point.`;
}

export function buildTeamsView(result: RulesResult, config?: OpsBriefConfig): TeamsView {
  const flaggedByTeam = new Map(result.brief.map((t) => [t.team, t.shown.length + t.more.length]));
  // The team furthest behind gets the lime bar.
  const behind = result.sprints
    .filter((s) => s.current?.health === "watch")
    .sort((a, b) => (b.current?.behindPoints ?? 0) - (a.current?.behindPoints ?? 0));
  const worst = behind[0]?.team ?? null;

  const rows: TeamRow[] = result.sprints.map((s) => {
    const level: FlagLevel = s.callout?.health ?? s.current?.health ?? "on_track";
    const c = s.current;
    return {
      team: s.team,
      badge: badge(level),
      sprint: c?.sprint ?? null,
      numbers: c ? `${c.done} of ${c.total} done` : null,
      bar: c ? { donePct: round(c.donePct), timePct: round(c.timePct), notice: s.team === worst } : null,
      reason: s.callout?.reason ?? c?.reason ?? "No sprint in progress for this team.",
      closed: s.closed.map(closedText),
      flagged: flaggedByTeam.get(s.team) ?? 0,
    };
  });

  // Teams that need a look first, then by name.
  const rank = (r: TeamRow) => (r.badge.word === "Concern" ? 0 : r.badge.word === "Watch" ? 1 : 2);
  rows.sort((a, b) => rank(a) - rank(b) || a.team.localeCompare(b.team));

  const watching = rows.filter((r) => rank(r) < 2).length;
  const sprintName = result.sprints.find((s) => s.current)?.current?.sprint;
  const currents = result.sprints.map((s) => s.current).filter((c) => c !== null);
  const pointsNote = currents.some((c) => c.unit === "points")
    ? estimatesNote(
        currents.reduce((n, c) => n + c.missingEstimates, 0),
        currents.reduce((n, c) => n + c.itemCount, 0),
        "sprint item",
      )
    : "";
  const estimatedNote = result.sprints.some((s) => s.closed.some((c) => c.estimated))
    ? " Some finished sprints have no Jira history, so the work planned at their start is taken from the items they list now."
    : "";
  return {
    headline:
      rows.length === 0 || (!sprintName && watching === 0)
        ? "No team has a sprint yet"
        : watching === 0
          ? rows.length === 1
            ? "The one team is on track"
            : `All ${plural(rows.length, "team")} are on track`
          : `${watching} of ${plural(rows.length, "team")} ${watching === 1 ? "is" : "are"} behind`,
    subline: sprintName
      ? `Work done against time passed in ${sprintName}. More than 20 points behind is Watch, an early warning, not a verdict. A finished sprint is judged on the work planned at its start.${pointsNote}${estimatedNote}`
      : `Sprint progress shows here once a sprint is under way.${estimatedNote}`,
    scopeNote: config?.sprints.scope_at_start === "listed" ? LISTED_SCOPE_NOTE : null,
    rows,
  };
}

// ---------------------------------------------------------------- OKRs

const OWNER_CALL: Record<string, string> = { on_track: "On track", at_risk: "At risk", off_track: "Off track" };

export interface OkrRow {
  key: string;
  summary: string;
  team: string;
  url: string | null;
  badge: Badge;
  bar: ProgressBar | null;
  /** Points behind the time passed, when behind. */
  gap: string | null;
  note: string | null;
  reason: string;
  ownerCall: string;
}

export interface OkrsView {
  headline: string;
  subline: string;
  rows: OkrRow[];
}

export function buildOkrsView(result: RulesResult, items: WorkItem[], config: OpsBriefConfig): OkrsView {
  const site = config.jira.site;
  const teams = new Map(items.map((i) => [i.key, i.team]));
  const worstKey =
    [...result.okrs].filter((o) => o.today && o.today.gapPoints > 0).sort((a, b) => (b.today?.gapPoints ?? 0) - (a.today?.gapPoints ?? 0))[0]
      ?.key ?? null;

  const rows: OkrRow[] = result.okrs.map((o) => {
    const t = o.today;
    return {
      key: o.key,
      summary: o.summary,
      team: o.team ?? teams.get(o.key) ?? NO_TEAM,
      url: jiraUrl(site, o.key),
      badge: badge(o.level),
      bar: t ? { donePct: round(t.donePct), timePct: round(t.timePct), notice: o.key === worstKey } : null,
      gap: t && t.gapPoints >= 1 ? `${Math.round(t.gapPoints)} points behind` : null,
      note: o.note,
      reason: o.reason,
      ownerCall: o.ownerCall ? OWNER_CALL[o.ownerCall] ?? "Not set" : "Not set",
    };
  });
  const order: Record<string, number> = { "At risk": 0, Watch: 1, "On track": 2 };
  rows.sort(
    (a, b) =>
      (order[a.badge.word] ?? 3) - (order[b.badge.word] ?? 3) ||
      Number(a.bar === null) - Number(b.bar === null) ||
      a.key.localeCompare(b.key, undefined, { numeric: true }),
  );

  const checks = result.okrs.map((o) => o.today).filter((t) => t !== null);
  const pointsNote = checks.some((t) => t.unit === "points")
    ? estimatesNote(
        checks.reduce((n, t) => n + t.missingEstimates, 0),
        checks.reduce((n, t) => n + t.itemCount, 0),
        "child item",
      )
    : "";
  const flagged = result.okrs.filter((o) => o.level !== "on_track").length;
  const behindNow = result.okrs.filter((o) => o.level === "on_track" && o.weeksBehind > 0).length;
  const weeks = config.rules.okrs.weeks_behind;
  return {
    headline:
      result.okrs.length === 0
        ? "No objectives to show yet"
        : flagged === 0
          ? `No objective has been behind ${plural(weeks, "week")} in a row`
          : `${plural(flagged, "objective")} ${flagged === 1 ? "has" : "have"} been behind ${plural(weeks, "week")} in a row`,
    subline:
      result.okrs.length === 0
        ? `Each open ${config.rules.okrs.objective_type} is an objective. Give it a start date, a due date and child items to see it here.`
        : `${plural(result.okrs.length, "objective")}. Child items done against time passed.${
            behindNow ? ` ${behindNow} ${behindNow === 1 ? "is" : "are"} behind this week and get flagged if still behind next week.` : ""
          }${pointsNote}`,
    rows,
  };
}

// ---------------------------------------------------------------- Rollouts

export interface PhaseColumn {
  name: string;
  label: string;
  count: number;
  items: ItemRef[];
}

export interface RolloutsView {
  headline: string;
  subline: string;
  phases: PhaseColumn[];
  flagItems: number;
  cleanupItems: number;
  overdue: (ItemRef & { reason: string })[];
  cleanupDays: number;
}

export function buildRolloutsView(result: RulesResult, items: WorkItem[], config: OpsBriefConfig): RolloutsView {
  const site = config.jira.site;
  const byKey = new Map(items.map((i) => [i.key, i]));
  const r = result.rollouts;
  const total = r.phases.reduce((s, p) => s + p.count, 0);
  const days = config.rules.rollouts.cleanup_due_days;
  return {
    headline:
      r.overdue.length === 0
        ? `${plural(total, "item")} in rollout, no flag cleanups past due`
        : `${plural(r.overdue.length, "flag cleanup")} past due`,
    subline: `Items by release phase label, in rollout order. A flag's cleanup is due ${days} days after its rollout reaches GA.`,
    phases: r.phases.map((p) => ({
      name: p.name,
      label: p.label,
      count: p.count,
      items: p.keys.map((k) => byKey.get(k)).filter((i): i is WorkItem => !!i).map((i) => ref(i, site)),
    })),
    flagItems: r.flagItems,
    cleanupItems: r.cleanupItems,
    overdue: r.overdue.map((o) => ({ ...ref(o.item, site), reason: o.reason })),
    cleanupDays: days,
  };
}

// ---------------------------------------------------------------- Decisions

export interface DecisionRow extends ItemRef {
  status: string;
  waiting: string;
  /** Open a week or more. */
  old: boolean;
  /** Also a cross-team dependency. */
  crossTeam: boolean;
}

export interface DecisionsView {
  headline: string;
  subline: string;
  rows: DecisionRow[];
  /** The labels that put an item here, for the empty state. */
  labels: string[];
}

/** A decision open this many days or more is marked, so old ones stand out. */
export const OLD_DECISION_DAYS = 7;

export function waitingText(days: number): string {
  return days === 0 ? "Opened today" : `Open ${plural(days, "day")}`;
}

export function buildDecisionsView(result: RulesResult, config: OpsBriefConfig): DecisionsView {
  const site = config.jira.site;
  const cross = new Set(result.crossTeam.map((c) => c.item.key));
  const rows = result.decisions.map((d) => ({
    ...ref(d.item, site),
    status: d.item.status,
    waiting: waitingText(d.waitingDays),
    old: d.waitingDays >= OLD_DECISION_DAYS,
    crossTeam: cross.has(d.item.key),
  }));
  return {
    headline: rows.length === 0 ? "Nothing is waiting on a decision" : `${plural(rows.length, "decision")} waiting`,
    subline: "Open items labelled as needing a decision, the longest wait first.",
    rows,
    labels: config.signals.decision_needed.labels,
  };
}

// ---------------------------------------------------------------- Shared

/** "Dec 17, 2026" for a screen's date line. */
export function asOfDate(now: Date, timeZone: string): string {
  return now.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone });
}

export { shortDate };
