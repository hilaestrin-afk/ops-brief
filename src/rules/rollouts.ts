/**
 * Rollouts and feature flags.
 *
 * - Items counted by release phase label, in the order of the settings file.
 * - Flag upkeep: how many feature-flag items and stale-flag cleanups there are.
 * - A flag's cleanup is due 30 days after its rollout reaches GA, so a GA
 *   item that has been Done for more than 30 days is flagged.
 * - A stale-flag cleanup item that has been open for more than 30 days is
 *   flagged.
 */
import type { OpsBriefConfig } from "../config/schema";
import type { WorkItem } from "../domain/types";
import { addDays, daysBetween, finishedOn, localDate, plural } from "./dates";

export interface PhaseCount {
  label: string;
  name: string;
  count: number;
  keys: string[];
}

export interface FlagCleanup {
  item: WorkItem;
  reason: string;
}

export interface RolloutView {
  phases: PhaseCount[];
  flagItems: number;
  cleanupItems: number;
  /** Cleanups that are overdue, oldest first. */
  overdue: FlagCleanup[];
}

export function evaluateRollouts(items: WorkItem[], config: OpsBriefConfig, today: string): RolloutView {
  const tz = config.time_zone;
  const r = config.rules.rollouts;
  const has = (item: WorkItem, labels: string[]) => {
    const wanted = new Set(labels.map((l) => l.toLowerCase()));
    return item.labels.some((l) => wanted.has(l.toLowerCase()));
  };

  const phases = r.phases.map((p) => {
    const keys = items.filter((i) => has(i, [p.label])).map((i) => i.key);
    return { label: p.label, name: p.name, count: keys.length, keys };
  });

  const overdue: (FlagCleanup & { days: number })[] = [];
  for (const item of items) {
    if (has(item, r.cleanup_labels) && item.statusCategory !== "done") {
      const open = daysBetween(localDate(item.created, tz), today);
      if (open > r.cleanup_due_days) {
        overdue.push({ item, days: open, reason: `Flag cleanup open for ${plural(open, "day")}, past the ${r.cleanup_due_days}-day limit.` });
      }
    }
    const reached = has(item, r.ga_labels) ? finishedOn(item, tz) : null;
    if (reached) {
      const since = daysBetween(reached, today);
      if (since > r.cleanup_due_days) {
        overdue.push({
          item,
          days: since,
          reason: `Reached GA on ${reached}, so its flag cleanup was due on ${addDays(reached, r.cleanup_due_days)}.`,
        });
      }
    }
  }

  return {
    phases,
    flagItems: items.filter((i) => has(i, r.flag_labels)).length,
    cleanupItems: items.filter((i) => has(i, r.cleanup_labels)).length,
    overdue: overdue.sort((a, b) => b.days - a.days).map(({ item, reason }) => ({ item, reason })),
  };
}
