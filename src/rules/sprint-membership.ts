/**
 * Which sprint an item was in on a given day.
 *
 * Jira lists every sprint an item is in now, including sprints it was carried
 * over from. Its change history says when the item joined or left each one.
 * Together they answer "was this item in the sprint when the sprint started?",
 * which is what a sprint's commitment means.
 *
 * Days, not minutes: anything in the sprint by the end of its first day counts
 * as planned at the start, because teams often finish planning on that day.
 *
 * Without history (the demo snapshot, or a Jira that sent none) the answer is
 * an estimate: an item that lists the sprint now is taken to have been in it
 * since it was created. Results say when they rest on that estimate.
 */
import type { WorkItem } from "../domain/types";
import { localDate } from "./dates";

/** A sprint, by Jira's sprint id or by its label (lower case). Never by name. */
export interface SprintKey {
  kind: "jira" | "label";
  id: string;
}

export interface Membership {
  member: boolean;
  /** True when the answer rests on the no-history estimate. */
  estimated: boolean;
}

export const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** The day a Jira timestamp falls on in the company's time zone. A bare date stays as it is. */
export function dayOf(value: string, timeZone: string): string {
  return DATE_ONLY.test(value) ? value : localDate(value, timeZone);
}

export function inSprintNow(item: WorkItem, key: SprintKey): boolean {
  if (key.kind === "label") return item.labels.some((l) => l.toLowerCase() === key.id);
  const listed = item.sprints ?? (item.sprint ? [item.sprint] : []);
  return listed.some((s) => s.id === key.id);
}

/** True if the item lists the sprint now or ever moved in or out of it. */
export function everInSprint(item: WorkItem, key: SprintKey): boolean {
  if (inSprintNow(item, key)) return true;
  return (item.sprintChanges ?? []).some((c) => c.kind === key.kind && (c.from.includes(key.id) || c.to.includes(key.id)));
}

/** Whether the item was in the sprint at the end of `day`. */
export function memberOn(item: WorkItem, key: SprintKey, day: string, timeZone: string): Membership {
  const exact = item.historyFrom !== null && item.historyFrom !== undefined;
  if (item.created && dayOf(item.created, timeZone) > day) return { member: false, estimated: !exact };

  const changes = (item.sprintChanges ?? []).filter((c) => c.kind === key.kind);
  const before = changes.filter((c) => dayOf(c.at, timeZone) <= day);
  const last = before[before.length - 1];
  if (last) return { member: last.to.includes(key.id), estimated: false };

  // History older than `historyFrom` may be missing, so before it the answer is an estimate.
  const known = exact && dayOf(item.historyFrom as string, timeZone) <= day;
  const first = changes[0];
  // Nothing changed by that day, so the item was as it was before its first change.
  if (first) return { member: first.from.includes(key.id), estimated: !known };
  // No change at all: it has been as it is now since it was created.
  return { member: inSprintNow(item, key), estimated: !known };
}
