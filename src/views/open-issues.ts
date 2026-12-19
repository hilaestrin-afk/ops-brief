/**
 * Turns the rules' output into exactly what the Open issues screen shows.
 *
 * Kept apart from the page so it can be tested without a browser: the page
 * only lays this out. Every row carries its reason as a plain sentence, and
 * its Jira link when the Jira address is known.
 */
import type { OpsBriefConfig } from "../config/schema";
import type { WorkItem } from "../domain/types";
import { statusStyles } from "../design/status";
import type { BriefEntry, LastSevenDays, RulesResult } from "../rules";
import { shortDate } from "../rules/dates";

export interface AttentionRow {
  key: string;
  summary: string;
  team: string;
  /** The flag that puts the item on the brief. */
  flag: BriefEntry["top"];
  mark: string;
  word: string;
  tone: string;
  /** Why it's flagged, one sentence. */
  reason: string;
  /** Other reasons the item is also flagged, shown smaller. */
  alsoFlagged: string[];
  customerImpact: boolean;
  due: string | null;
  url: string | null;
}

export interface StripNumber {
  label: string;
  value: number;
}

export interface WeekCount {
  id: "done" | "started" | "added" | "overdue";
  label: string;
  value: number;
  items: { key: string; summary: string; team: string | null; url: string | null }[];
}

export interface OpenIssuesView {
  title: string;
  headline: { count: number; rest: string };
  subline: string;
  strip: StripNumber[];
  week: { range: string; counts: WeekCount[]; note: string };
  /** Top flags per team, the brief itself. */
  rows: AttentionRow[];
  /** Flagged items past the per-team limit, for "Show all". */
  moreRows: AttentionRow[];
  teamsFlagged: number;
  teamsTotal: number;
  /** The team the view is narrowed to, or null for all teams. */
  team: string | null;
}

/** "Dec 23" from "2026-12-23". */
export { shortDate };

export function jiraUrl(site: string | undefined, key: string): string | null {
  if (!site) return null;
  return `${site.replace(/\/+$/, "")}/browse/${encodeURIComponent(key)}`;
}

function toRow(entry: BriefEntry, site: string | undefined): AttentionRow {
  const style = statusStyles[entry.top];
  const topFlag = entry.flags.find((f) => f.kind === entry.top);
  const also = entry.flags
    .filter((f) => f.kind !== entry.top && f.kind in statusStyles)
    .map((f) => statusStyles[f.kind as keyof typeof statusStyles].word);
  return {
    key: entry.item.key,
    summary: entry.item.summary,
    team: entry.item.team ?? "No team",
    flag: entry.top,
    mark: style.mark,
    word: style.word,
    tone: style.tone,
    reason: topFlag?.reasons[0] ?? "",
    alsoFlagged: also,
    customerImpact: entry.customerImpact,
    due: entry.item.dueDate ? shortDate(entry.item.dueDate) : null,
    url: jiraUrl(site, entry.item.key),
  };
}

function weekItems(items: WorkItem[], site: string | undefined) {
  return items.map((i) => ({ key: i.key, summary: i.summary, team: i.team, url: jiraUrl(site, i.key) }));
}

/** What the week's numbers count, in a sentence, so no number reads two ways. */
export const WEEK_NOTE =
  "Started counts work moved to In Progress this week that is still in progress. Work started and finished in the same week counts once, as done.";

function weekCounts(week: LastSevenDays, site: string | undefined): WeekCount[] {
  return [
    { id: "done", label: "done", value: week.done.length, items: weekItems(week.done, site) },
    { id: "started", label: "started & still active", value: week.started.length, items: weekItems(week.started, site) },
    { id: "added", label: "new", value: week.added.length, items: weekItems(week.added, site) },
    { id: "overdue", label: "overdue", value: week.overdue.length, items: weekItems(week.overdue, site) },
  ];
}

export function buildOpenIssuesView(result: RulesResult, items: WorkItem[], config: OpsBriefConfig, team: string | null = null): OpenIssuesView {
  const site = config.jira.site;
  // One table for all teams, so rank across teams the way the brief ranks
  // within a team: worst flag first, then customer impact, then the older item.
  const order = config.rules.brief.order;
  const byRank = (a: BriefEntry, b: BriefEntry) =>
    order.indexOf(a.top) - order.indexOf(b.top) ||
    Number(b.customerImpact) - Number(a.customerImpact) ||
    b.ageDays - a.ageDays ||
    a.item.key.localeCompare(b.item.key, undefined, { numeric: true });
  const rows = result.brief.flatMap((t) => t.shown).sort(byRank).map((e) => toRow(e, site));
  const moreRows = result.brief.flatMap((t) => t.more).sort(byRank).map((e) => toRow(e, site));
  const all = [...rows, ...moreRows];
  const count = (flag: AttentionRow["flag"]) => all.filter((r) => r.flag === flag).length;

  const teamsTotal = new Set(items.map((i) => i.team ?? "No team")).size;
  const teamsFlagged = result.brief.length;
  const flaggedCount = all.length;

  return {
    title: config.title,
    headline: {
      count: flaggedCount,
      rest: flaggedCount === 1 ? "item needs a push this week" : "items need a push this week",
    },
    subline:
      flaggedCount === 0
        ? team !== null
          ? `Nothing is flagged in ${team}. Every open item is moving and on time.`
          : "Nothing is flagged. Every open item is moving and on time."
        : team !== null
          ? `In ${team}. Each one says why it's here.`
          : `Across ${teamsFlagged} of ${teamsTotal} teams. Each one says why it's here.`,
    strip: [
      { label: "Escalations", value: count("escalation") },
      { label: "Blocked", value: count("blocked") },
      { label: "At risk", value: count("at_risk") },
      { label: "Stuck or watch", value: count("stuck") + count("watch") },
      { label: "Decisions waiting", value: result.decisions.length },
    ],
    week: {
      range: `${shortDate(result.lastWeek.from)} to ${shortDate(result.lastWeek.to)}`,
      counts: weekCounts(result.lastWeek, site),
      note: WEEK_NOTE,
    },
    rows,
    moreRows,
    teamsFlagged,
    teamsTotal,
    team,
  };
}
