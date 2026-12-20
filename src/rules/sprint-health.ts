/**
 * Team sprint health. Two signals:
 *
 * - During the sprint (early warning): the share of the work in the sprint now
 *   that is Done, against the share of sprint time passed. More than 20
 *   points behind is Watch, never a verdict.
 * - After the sprint: of the work planned when the sprint started (its
 *   commitment), the share finished by the sprint's last day. 80% or more is
 *   On track, 65% to 80% is Watch, below 65% is Concern.
 *
 * The commitment is what was in the sprint at the end of its first day, read
 * from each item's sprint history (see sprint-membership.ts). Work added later
 * is counted on its own and never raises or lowers the completion share, so the
 * share can't pass 100%. Work carried over to the next sprint stays in the
 * sprint it was planned in, as not finished. Work taken out of the sprint
 * before it ended stays in the commitment, as not finished.
 *
 * A finished sprint calls a team out only when the pattern holds for the last
 * 3 sprints. Counts use items, or story points when `measure: points` (an
 * item with no estimate counts as 1 point, see estimates.ts).
 *
 * Sprints come from real Jira sprints, told apart by Jira's sprint id, or from
 * sprint labels with dates from the settings file (as on Keel's team-managed
 * board). Names are only shown.
 */
import type { OpsBriefConfig } from "../config/schema";
import type { WorkItem } from "../domain/types";
import { addDays, daysBetween, finishedOn, shareOfTimePassed } from "./dates";
import { missingEstimates, totalWeight, unitFor, type Unit } from "./estimates";
import { DATE_ONLY, dayOf, everInSprint, inSprintNow, memberOn, type SprintKey } from "./sprint-membership";
import type { Health } from "./types";

export interface SprintWindow {
  key: SprintKey;
  /** For display only. */
  name: string;
  /** First and last day, as YYYY-MM-DD in the company's time zone. */
  start: string;
  end: string;
}

export interface CurrentSprintHealth {
  sprint: string;
  /** What done and total count. */
  unit: Unit;
  done: number;
  total: number;
  /** Items in the sprint, and how many of them have no estimate (each counted as 1 point when the unit is points). */
  itemCount: number;
  missingEstimates: number;
  donePct: number;
  timePct: number;
  /** Points of time passed minus points done. Positive means behind. */
  behindPoints: number;
  health: Exclude<Health, "concern">;
  reason: string;
}

export interface ClosedSprintHealth {
  sprint: string;
  /** Work in the sprint at the end of its first day. */
  committed: number;
  /** Of the commitment, finished by the sprint's last day. */
  finished: number;
  /** finished / committed. Never above 100. */
  finishedPct: number;
  /** Work that joined after the first day, and how much of it was finished. */
  added: number;
  addedFinished: number;
  /** Committed work taken out of the sprint before it ended, unfinished. */
  removed: number;
  /** True when some of these numbers rest on items with no change history. */
  estimated: boolean;
  health: Health;
}

export interface TeamSprintHealth {
  team: string;
  current: CurrentSprintHealth | null;
  closed: ClosedSprintHealth[];
  /** Set only when the last few finished sprints all missed. */
  callout: { health: Exclude<Health, "on_track">; reason: string } | null;
}

/** Which sprints exist, from Jira or from the settings file. */
export function sprintWindows(items: WorkItem[], config: OpsBriefConfig): SprintWindow[] {
  const tz = config.time_zone;
  const source = config.sprints.source;
  const hasJiraSprints = items.some((i) => i.sprint || (i.sprints?.length ?? 0) > 0);
  if (source === "jira" || (source === "auto" && hasJiraSprints)) {
    const seen = new Map<string, SprintWindow>();
    for (const item of items) {
      for (const s of item.sprints ?? (item.sprint ? [item.sprint] : [])) {
        if (!s.start || !s.end || seen.has(s.id)) continue;
        seen.set(s.id, { key: { kind: "jira", id: s.id }, name: s.name, ...sprintDays(s.start, s.end, tz) });
      }
    }
    return [...seen.values()].sort((a, b) => a.start.localeCompare(b.start) || a.key.id.localeCompare(b.key.id));
  }
  return config.sprints.dates
    .map((d) => ({ key: { kind: "label" as const, id: d.label.toLowerCase() }, name: d.label, start: d.start, end: d.end }))
    .sort((a, b) => a.start.localeCompare(b.start));
}

const DAY_MS = 24 * 60 * 60 * 1000;
/** Up to this much past a whole number of days still counts as that number (clock changes). */
const DAY_SLACK_MS = 90 * 60 * 1000;

/**
 * A Jira sprint's first and last day. Jira gives exact moments, and a
 * two-week sprint usually ends at the same hour it started (Wednesday 10:00 to
 * Wednesday 10:00). Counting both end days would make it 15 days long and put
 * the changeover day in two sprints. So the length is counted in 24-hour
 * blocks from the start, and the last day is the day the last block starts on.
 * A sprint that ends later in the day than it started (Monday 09:00 to Friday
 * 17:00) keeps its end day. Bare dates are used as they are.
 */
export function sprintDays(start: string, end: string, timeZone: string): { start: string; end: string } {
  const first = dayOf(start, timeZone);
  if (DATE_ONLY.test(start) || DATE_ONLY.test(end)) return { start: first, end: dayOf(end, timeZone) };
  const span = Date.parse(end) - Date.parse(start);
  if (!(span > 0)) return { start: first, end: dayOf(end, timeZone) };
  const days = Math.max(1, Math.ceil((span - DAY_SLACK_MS) / DAY_MS));
  return { start: first, end: addDays(first, days - 1) };
}

const pct = (part: number, whole: number) => (whole === 0 ? 0 : (part / whole) * 100);

function finishedBy(item: WorkItem, day: string, tz: string): boolean {
  const finished = finishedOn(item, tz);
  return finished !== null && finished <= day;
}

function closedHealth(finishedPct: number, rules: OpsBriefConfig["rules"]["sprint_health"]): Health {
  if (finishedPct >= rules.on_track_min) return "on_track";
  return finishedPct >= rules.concern_below ? "watch" : "concern";
}

function evaluateClosed(w: SprintWindow, mine: WorkItem[], unit: Unit, config: OpsBriefConfig): ClosedSprintHealth | null {
  const tz = config.time_zone;
  let estimated = false;
  const atStart = (i: WorkItem) => {
    const m = memberOn(i, w.key, w.start, tz);
    if (m.estimated) estimated = true;
    return m.member;
  };
  const atEnd = (i: WorkItem) => memberOn(i, w.key, w.end, tz).member;

  // Imported or made-up data: take the work the sprint lists now as its plan.
  if (config.sprints.scope_at_start === "listed") {
    const listed = mine.filter((i) => inSprintNow(i, w.key));
    if (listed.length === 0) return null;
    const committedWeight = totalWeight(listed, unit);
    const finished = totalWeight(listed.filter((i) => finishedBy(i, w.end, tz)), unit);
    const finishedPct = pct(finished, committedWeight);
    return {
      sprint: w.name, committed: committedWeight, finished, finishedPct, added: 0, addedFinished: 0, removed: 0,
      estimated: false, health: closedHealth(finishedPct, config.rules.sprint_health),
    };
  }

  const touched = mine.filter((i) => everInSprint(i, w.key));
  const committed = touched.filter(atStart);
  if (committed.length === 0) return null;
  const added = touched.filter((i) => {
    if (committed.includes(i)) return false;
    if (atEnd(i)) return true;
    // Joined and finished during the sprint, then moved out.
    const finished = finishedOn(i, tz);
    return finished !== null && finished >= w.start && finished <= w.end && memberOn(i, w.key, finished, tz).member;
  });
  const finishedCommitted = committed.filter((i) => finishedBy(i, w.end, tz));
  const removed = committed.filter((i) => !atEnd(i) && !finishedBy(i, w.end, tz));

  const committedWeight = totalWeight(committed, unit);
  const finished = totalWeight(finishedCommitted, unit);
  const finishedPct = pct(finished, committedWeight);
  return {
    sprint: w.name,
    committed: committedWeight,
    finished,
    finishedPct,
    added: totalWeight(added, unit),
    addedFinished: totalWeight(added.filter((i) => finishedBy(i, w.end, tz)), unit),
    removed: totalWeight(removed, unit),
    estimated,
    health: closedHealth(finishedPct, config.rules.sprint_health),
  };
}

function evaluateCurrent(w: SprintWindow, mine: WorkItem[], unit: Unit, config: OpsBriefConfig, today: string): CurrentSprintHealth | null {
  const rules = config.rules.sprint_health;
  const inSprint = mine.filter((i) => inSprintNow(i, w.key));
  if (inSprint.length === 0) return null;
  const total = totalWeight(inSprint, unit);
  const done = totalWeight(inSprint.filter((i) => i.statusCategory === "done"), unit);
  const donePct = pct(done, total);
  const timePct = shareOfTimePassed(w.start, w.end, today);
  const behind = timePct - donePct;
  const day = daysBetween(w.start, today) + 1;
  const length = daysBetween(w.start, w.end) + 1;
  const summary = `${done} of ${total} ${unit} Done (${Math.round(donePct)}%) on day ${day} of ${length}`;
  const isBehind = behind > rules.behind_points;
  return {
    sprint: w.name,
    unit,
    done,
    total,
    itemCount: inSprint.length,
    missingEstimates: missingEstimates(inSprint).missing,
    donePct,
    timePct,
    behindPoints: behind,
    health: isBehind ? "watch" : "on_track",
    reason: isBehind
      ? `${summary}, about ${Math.round(behind)} points behind the time passed.`
      : `${summary}.`,
  };
}

export function evaluateSprintHealth(
  items: WorkItem[],
  history: WorkItem[],
  config: OpsBriefConfig,
  today: string,
): TeamSprintHealth[] {
  const rules = config.rules.sprint_health;

  const pool = new Map<string, WorkItem>();
  for (const item of [...history, ...items]) pool.set(item.key, item);
  const all = [...pool.values()];
  const unit = unitFor(rules.measure, all);
  const windows = sprintWindows(all, config);
  const teams = [...new Set(all.map((i) => i.team).filter((t): t is string => !!t))].sort();

  return teams.map((team) => {
    const mine = all.filter((i) => i.team === team);
    let current: CurrentSprintHealth | null = null;
    const closed: ClosedSprintHealth[] = [];

    for (const w of windows) {
      if (w.start <= today && today <= w.end) {
        current = evaluateCurrent(w, mine, unit, config, today) ?? current;
      } else if (w.end < today) {
        const result = evaluateClosed(w, mine, unit, config);
        if (result) closed.push(result);
      }
    }

    const recent = closed.slice(-rules.trend_sprints);
    let callout: TeamSprintHealth["callout"] = null;
    if (recent.length >= rules.trend_sprints && recent.every((s) => s.health !== "on_track")) {
      const health = recent.every((s) => s.health === "concern") ? "concern" : "watch";
      const list = recent.map((s) => `${s.sprint} ${Math.round(s.finishedPct)}%`).join(", ");
      callout = {
        health,
        reason: `Finished less than ${rules.on_track_min}% of the work planned at the start in each of the last ${recent.length} sprints (${list}).`,
      };
    }
    return { team, current, closed, callout };
  });
}
