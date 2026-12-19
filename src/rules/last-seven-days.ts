/**
 * The Last 7 days strip: what was done, started, added and went overdue in
 * the past week.
 *
 * It needs no saved history. Jira already records when each item was
 * created, finished and last changed status, so one read is enough.
 *
 * The week is today and the 6 days before it, in the company's time zone.
 *
 * - Done: finished in the week (resolution date, or the last status change
 *   when Jira left the resolution date empty).
 * - Started & still active: In Progress now, and moved there during the week.
 *   An item that started and finished in the same week counts once, as done,
 *   so the screen labels this number "started & still active" and says so.
 * - New: created in the week.
 * - Overdue: not done, and its due date passed during the week, so it went
 *   overdue in the last 7 days. Items overdue for longer are already in the
 *   brief as At risk.
 */
import type { WorkItem } from "../domain/types";
import { addDays, finishedOn, localDate } from "./dates";

export const WEEK_DAYS = 7;

export interface LastSevenDays {
  /** The first day of the week counted, as YYYY-MM-DD. */
  from: string;
  /** Today, the last day counted. */
  to: string;
  done: WorkItem[];
  started: WorkItem[];
  added: WorkItem[];
  overdue: WorkItem[];
}

const byKey = (a: WorkItem, b: WorkItem) => a.key.localeCompare(b.key, "en", { numeric: true });

export function lastSevenDays(items: WorkItem[], today: string, timeZone: string): LastSevenDays {
  const from = addDays(today, -(WEEK_DAYS - 1));
  const inWeek = (date: string | null) => date !== null && date >= from && date <= today;

  const done: WorkItem[] = [];
  const started: WorkItem[] = [];
  const added: WorkItem[] = [];
  const overdue: WorkItem[] = [];

  for (const item of items) {
    if (inWeek(finishedOn(item, timeZone))) done.push(item);
    if (item.statusCategory === "in_progress" && item.statusChangedAt && inWeek(localDate(item.statusChangedAt, timeZone))) {
      started.push(item);
    }
    if (inWeek(localDate(item.created, timeZone))) added.push(item);
    // Due yesterday at the latest: an item due today isn't overdue yet.
    if (item.statusCategory !== "done" && item.dueDate && item.dueDate < today && item.dueDate >= addDays(today, -WEEK_DAYS)) {
      overdue.push(item);
    }
  }

  return {
    from,
    to: today,
    done: done.sort(byKey),
    started: started.sort(byKey),
    added: added.sort(byKey),
    overdue: overdue.sort(byKey),
  };
}
