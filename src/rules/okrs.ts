/**
 * OKRs: each epic (the `rules.okrs.objective_type` setting) is an objective.
 *
 * Two things side by side, never merged:
 * - The computed gap: the share of its child items that are Done, weighed by
 *   story points (an item with no estimate counts as 1 point, the same rule
 *   as the Teams screen, see estimates.ts; the `measure` setting can count
 *   every item the same instead), against
 *   the share of time passed between its start and due dates. More than 15
 *   points behind is At risk, 10 to 15 is Watch. It's flagged only when it
 *   has stayed behind at each weekly check for 2 weeks in a row (the
 *   `weeks_behind` setting), so one slow week doesn't raise it.
 * - The owner's call: On track, At risk or Off track, read from labels that
 *   start with the `fields.owner_call` prefix, e.g. okr-on-track.
 *
 * Earlier weeks are worked out from Jira's own dates (when each child was
 * created and resolved), so no saved history is needed.
 */
import type { OpsBriefConfig } from "../config/schema";
import type { WorkItem } from "../domain/types";
import { addDays, finishedOn, localDate, shareOfTimePassed } from "./dates";
import { missingEstimates, totalWeight, unitFor } from "./estimates";

export type OkrLevel = "on_track" | "watch" | "at_risk";
export type OwnerCall = "on_track" | "at_risk" | "off_track";

export interface OkrCheck {
  date: string;
  /** What done and total count: story points, or items when no child has points or the setting says items. */
  unit: "points" | "items";
  done: number;
  total: number;
  /** Child items counted, and how many have no estimate (each counted as 1 point when the unit is points). */
  itemCount: number;
  missingEstimates: number;
  donePct: number;
  timePct: number;
  gapPoints: number;
  level: OkrLevel;
}

export interface OkrStatus {
  key: string;
  summary: string;
  team: string | null;
  /** Today's numbers, or null when they can't be worked out. */
  today: OkrCheck | null;
  /** The flag after the weeks-in-a-row test. */
  level: OkrLevel;
  /** How many weekly checks in a row (ending today) were behind. */
  weeksBehind: number;
  /** Why there's no number, e.g. "Needs a start date". */
  note: string | null;
  reason: string;
  ownerCall: OwnerCall | null;
}

const LEVEL_RANK: Record<OkrLevel, number> = { on_track: 0, watch: 1, at_risk: 2 };

function check(epic: WorkItem, children: WorkItem[], date: string, config: OpsBriefConfig): OkrCheck | null {
  const tz = config.time_zone;
  const { at_risk_points, watch_points } = config.rules.okrs;
  if (!epic.startDate || !epic.dueDate || date < epic.startDate) return null;
  const existing = children.filter((c) => localDate(c.created, tz) <= date);
  if (existing.length === 0) return null;
  const unit = unitFor(config.rules.okrs.measure, children);
  const total = totalWeight(existing, unit);
  if (total === 0) return null;
  const done = totalWeight(
    existing.filter((c) => {
      const finished = finishedOn(c, tz);
      return finished !== null && finished <= date;
    }),
    unit,
  );
  const donePct = (done / total) * 100;
  const timePct = shareOfTimePassed(epic.startDate, epic.dueDate, date);
  const gapPoints = timePct - donePct;
  const level: OkrLevel = gapPoints > at_risk_points ? "at_risk" : gapPoints >= watch_points ? "watch" : "on_track";
  const missing = missingEstimates(existing).missing;
  return { date, unit, done, total, itemCount: existing.length, missingEstimates: missing, donePct, timePct, gapPoints, level };
}

function ownerCall(epic: WorkItem, prefix: string): OwnerCall | null {
  if (!prefix) return null;
  const p = prefix.toLowerCase();
  for (const label of epic.labels) {
    const rest = label.toLowerCase();
    if (!rest.startsWith(p)) continue;
    const call = rest.slice(p.length).replace(/[\s_]/g, "-");
    if (call === "on-track") return "on_track";
    if (call === "at-risk") return "at_risk";
    if (call === "off-track") return "off_track";
  }
  return null;
}

export function evaluateOkrs(items: WorkItem[], config: OpsBriefConfig, today: string): OkrStatus[] {
  const { objective_type, weeks_behind } = config.rules.okrs;
  const type = objective_type.toLowerCase();
  const epics = items.filter((i) => i.type.toLowerCase() === type && i.statusCategory !== "done");

  return epics
    .map((epic): OkrStatus => {
      const children = items.filter((i) => i.parent === epic.key);
      const base = { key: epic.key, summary: epic.summary, team: epic.team, ownerCall: ownerCall(epic, config.fields.owner_call) };
      const missing = !epic.startDate ? "Needs a start date" : !epic.dueDate ? "Needs a due date" : children.length === 0 ? "Has no child items" : null;
      if (missing) {
        return { ...base, today: null, level: "on_track", weeksBehind: 0, note: missing, reason: `${missing}, so there's no gap to show.` };
      }
      const now = check(epic, children, today, config);
      if (!now) {
        return { ...base, today: null, level: "on_track", weeksBehind: 0, note: "Not started yet", reason: "Its start date hasn't come yet." };
      }

      // Weekly checks, newest first: today, a week ago, two weeks ago, ...
      const checks: OkrCheck[] = [now];
      for (let week = 1; week < weeks_behind; week++) {
        const earlier = check(epic, children, addDays(today, -7 * week), config);
        if (!earlier) break;
        checks.push(earlier);
      }
      let weeksBehind = 0;
      for (const c of checks) {
        if (c.level === "on_track") break;
        weeksBehind++;
      }

      const counted = now.unit === "points" ? "story points" : "child items";
      const numbers = `${now.done} of ${now.total} ${counted} Done (${Math.round(now.donePct)}%), with ${Math.round(now.timePct)}% of the time passed`;
      if (weeksBehind >= weeks_behind) {
        // The milder of the weeks, so one bad week can't make it At risk.
        const level = checks
          .slice(0, weeks_behind)
          .map((c) => c.level)
          .reduce((a, b) => (LEVEL_RANK[a] <= LEVEL_RANK[b] ? a : b));
        return {
          ...base, today: now, level, weeksBehind, note: null,
          reason: `${numbers}, ${Math.round(now.gapPoints)} points behind. Behind at each weekly check for ${weeks_behind} weeks.`,
        };
      }
      if (now.level !== "on_track") {
        return {
          ...base, today: now, level: "on_track", weeksBehind, note: null,
          reason: `${numbers}, ${Math.round(now.gapPoints)} points behind. It's flagged if it's still behind next week.`,
        };
      }
      return { ...base, today: now, level: "on_track", weeksBehind: 0, note: null, reason: `${numbers}.` };
    })
    .sort((a, b) => a.key.localeCompare(b.key, undefined, { numeric: true }));
}
