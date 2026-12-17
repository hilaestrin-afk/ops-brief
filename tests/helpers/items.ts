/** Small, made-up work items for rule tests. Only the fields a test sets matter. */
import type { WorkItem } from "@/domain/types";
import { parseConfig } from "@/config/load";

export function item(key: string, overrides: Partial<WorkItem> = {}): WorkItem {
  return {
    key,
    summary: `Item ${key}`,
    type: "Task",
    status: "In Progress",
    statusCategory: "in_progress",
    priority: "Medium",
    labels: [],
    parent: null,
    team: "Payments",
    startDate: null,
    dueDate: null,
    created: "2026-12-01T09:00:00Z",
    updated: "2026-12-17T08:00:00Z",
    // Moved today, so no age rule fires unless a test sets an older date.
    statusChangedAt: "2026-12-17T08:00:00Z",
    resolvedAt: null,
    links: [],
    ...overrides,
  };
}

/** A finished item that took `days` from start to done, for team history. */
export function finished(key: string, team: string, days: number): WorkItem {
  const start = new Date(Date.UTC(2026, 8, 1));
  const done = new Date(start.getTime() + days * 86_400_000).toISOString();
  return item(key, {
    team,
    status: "Done",
    statusCategory: "done",
    startDate: "2026-09-01",
    created: "2026-09-01T09:00:00Z",
    statusChangedAt: done,
    resolvedAt: done,
  });
}

/** Settings for tests: UTC, so dates are easy to read. */
export function testConfig(yaml = "") {
  return parseConfig(`time_zone: UTC\n${yaml}`);
}

/** A moment at noon UTC on the given day. */
export const noon = (date: string) => new Date(`${date}T12:00:00Z`);
