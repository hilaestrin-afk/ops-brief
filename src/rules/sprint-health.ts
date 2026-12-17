/**
 * Team sprint health. Two signals:
 *
 * - During the sprint (early warning): the share of the team's sprint items
 *   that are Done, against the share of sprint time passed. More than 20
 *   points behind is Watch, never a verdict.
 * - After the sprint: the share of planned items finished by the sprint's
 *   last day. 80% to 115% is On track, 65% to 80% is Watch, below 65% is
 *   Concern, and above 115% is Watch too, because the plan was off.
 *
 * A finished sprint calls a team out only when the pattern holds for the last
 * 3 sprints. Counts use items, or story points when `measure: points`.
 *
 * Sprints come from real Jira sprints, or from sprint labels with dates from
 * the settings file (as on Keel's team-managed board).
 */
import type { OpsBriefConfig } from "../config/schema";
import type { WorkItem } from "../domain/types";
import { daysBetween, finishedOn, shareOfTimePassed } from "./dates";
import type { Health } from "./types";

export interface SprintWindow {
  name: string;
  start: string;
  end: string;
  /** Picks out the items planned in this sprint. */
  has: (item: WorkItem) => boolean;
}

export interface CurrentSprintHealth {
  sprint: string;
  done: number;
  total: number;
  donePct: number;
  timePct: number;
  /** Points of time passed minus points done. Positive means behind. */
  behindPoints: number;
  health: Exclude<Health, "concern">;
  reason: string;
}

export interface ClosedSprintHealth {
  sprint: string;
  planned: number;
  finished: number;
  finishedPct: number;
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
  const source = config.sprints.source;
  const hasJiraSprints = items.some((i) => i.sprint);
  if (source === "jira" || (source === "auto" && hasJiraSprints)) {
    const seen = new Map<string, SprintWindow>();
    for (const item of items) {
      const s = item.sprint;
      if (!s?.start || !s.end || seen.has(s.name)) continue;
      seen.set(s.name, { name: s.name, start: s.start, end: s.end, has: (i) => i.sprint?.name === s.name });
    }
    return [...seen.values()].sort((a, b) => a.start.localeCompare(b.start));
  }
  return config.sprints.dates
    .map((d) => ({
      name: d.label,
      start: d.start,
      end: d.end,
      has: (i: WorkItem) => i.labels.some((l) => l.toLowerCase() === d.label.toLowerCase()),
    }))
    .sort((a, b) => a.start.localeCompare(b.start));
}

const pct = (part: number, whole: number) => (whole === 0 ? 0 : (part / whole) * 100);

export function evaluateSprintHealth(
  items: WorkItem[],
  history: WorkItem[],
  config: OpsBriefConfig,
  today: string,
): TeamSprintHealth[] {
  const tz = config.time_zone;
  const rules = config.rules.sprint_health;
  const weight = (i: WorkItem) => (rules.measure === "points" ? (i.points ?? 0) : 1);
  const unit = rules.measure === "points" ? "points" : "items";

  const pool = new Map<string, WorkItem>();
  for (const item of [...history, ...items]) pool.set(item.key, item);
  const all = [...pool.values()];
  const windows = sprintWindows(all, config);
  const teams = [...new Set(all.map((i) => i.team).filter((t): t is string => !!t))].sort();

  return teams.map((team) => {
    const mine = all.filter((i) => i.team === team);
    let current: CurrentSprintHealth | null = null;
    const closed: ClosedSprintHealth[] = [];

    for (const w of windows) {
      const planned = mine.filter(w.has);
      if (planned.length === 0) continue;
      const total = planned.reduce((sum, i) => sum + weight(i), 0);

      if (w.start <= today && today <= w.end) {
        const done = planned.filter((i) => i.statusCategory === "done").reduce((s, i) => s + weight(i), 0);
        const donePct = pct(done, total);
        const timePct = shareOfTimePassed(w.start, w.end, today);
        const behind = timePct - donePct;
        const day = daysBetween(w.start, today) + 1;
        const length = daysBetween(w.start, w.end) + 1;
        const summary = `${done} of ${total} ${unit} Done (${Math.round(donePct)}%) on day ${day} of ${length}`;
        current =
          behind > rules.behind_points
            ? {
                sprint: w.name, done, total, donePct, timePct, behindPoints: behind, health: "watch",
                reason: `${summary}, about ${Math.round(behind)} points behind the time passed.`,
              }
            : {
                sprint: w.name, done, total, donePct, timePct, behindPoints: behind, health: "on_track",
                reason: `${summary}.`,
              };
      } else if (w.end < today) {
        const finished = planned
          .filter((i) => {
            const finished = finishedOn(i, tz);
            return finished !== null && finished <= w.end;
          })
          .reduce((s, i) => s + weight(i), 0);
        const finishedPct = pct(finished, total);
        const health: Health =
          finishedPct > rules.on_track_max
            ? "watch"
            : finishedPct >= rules.on_track_min
              ? "on_track"
              : finishedPct >= rules.concern_below
                ? "watch"
                : "concern";
        closed.push({ sprint: w.name, planned: total, finished, finishedPct, health });
      }
    }

    const recent = closed.slice(-rules.trend_sprints);
    let callout: TeamSprintHealth["callout"] = null;
    if (recent.length >= rules.trend_sprints && recent.every((s) => s.health !== "on_track")) {
      const health = recent.every((s) => s.health === "concern") ? "concern" : "watch";
      const list = recent.map((s) => `${s.sprint} ${Math.round(s.finishedPct)}%`).join(", ");
      callout = { health, reason: `Missed the plan in each of the last ${recent.length} sprints (${list}).` };
    }
    return { team, current, closed, callout };
  });
}
