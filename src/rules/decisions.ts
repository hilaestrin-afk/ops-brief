/** Decisions: open items labelled decision-needed, oldest first, with how long each has waited. */
import type { OpsBriefConfig } from "../config/schema";
import type { WorkItem } from "../domain/types";
import { daysBetween, localDate } from "./dates";

export interface Decision {
  item: WorkItem;
  waitingDays: number;
}

export function evaluateDecisions(items: WorkItem[], config: OpsBriefConfig, today: string): Decision[] {
  const wanted = new Set(config.signals.decision_needed.labels.map((l) => l.toLowerCase()));
  return items
    .filter((i) => i.statusCategory !== "done" && i.labels.some((l) => wanted.has(l.toLowerCase())))
    .map((item) => ({ item, waitingDays: Math.max(daysBetween(localDate(item.created, config.time_zone), today), 0) }))
    .sort((a, b) => b.waitingDays - a.waitingDays || a.item.created.localeCompare(b.item.created));
}
