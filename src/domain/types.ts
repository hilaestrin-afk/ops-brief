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
  /** Links to other items, e.g. "is blocked by", with whether the linked item is still open. */
  links: ItemLink[];
  /** The item's current Jira sprint, when the board uses real sprints. Sprint labels are read from labels instead. */
  sprint?: SprintRef | null;
  /** Story points, when the site has the field. Counts use items by default. */
  points?: number | null;
  /** True for made-up history items that exist only in the demo snapshot. */
  synthetic?: boolean;
}

export interface ItemLink {
  /** How the link reads from this item's side, e.g. "is blocked by" or "blocks". */
  relation: string;
  key: string;
  /** True while the linked item isn't Done. */
  open: boolean;
}

export interface SprintRef {
  name: string;
  state: "future" | "active" | "closed";
  start: string | null;
  end: string | null;
}

export interface Snapshot {
  /** The moment the snapshot was read. Demo mode treats this as "today". */
  takenAt: string;
  source: string;
  items: WorkItem[];
  /** Older finished items, made up for the demo, so team-history rules have data. */
  history: WorkItem[];
}
