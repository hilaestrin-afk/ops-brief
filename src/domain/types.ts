/**
 * The one shape every part of Ops Brief works with.
 *
 * The Jira reader turns Jira's large responses into these small records and
 * keeps nothing else. The rules and the screens only ever see this shape, so
 * they work the same on live Jira and on the demo snapshot.
 */

/** Jira files every status, whatever its name, into one of three groups. */
export type StatusCategory = "todo" | "in_progress" | "done";

export interface WorkItem {
  key: string;
  summary: string;
  type: string;
  status: string;
  statusCategory: StatusCategory;
  priority: string | null;
  labels: string[];
  /** The parent's key (an epic, or the item a subtask belongs to). */
  parent: string | null;
  team: string | null;
  startDate: string | null;
  dueDate: string | null;
  created: string;
  updated: string;
  /** When the item last moved between To Do, In Progress and Done. */
  statusChangedAt: string | null;
  resolvedAt: string | null;
  /** Open "is blocked by" and other links, by the linked item's key. */
  links: { type: string; direction: "inward" | "outward"; key: string }[];
  /** True for made-up history items that exist only in the demo snapshot. */
  synthetic?: boolean;
}

export interface Snapshot {
  /** The moment the snapshot was read. Demo mode treats this as "today". */
  takenAt: string;
  source: string;
  items: WorkItem[];
  /** Older finished items, made up for the demo, so team-history rules have data. */
  history: WorkItem[];
}
