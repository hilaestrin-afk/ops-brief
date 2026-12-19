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
  /**
   * Every Jira sprint the item is in or was carried over from, as Jira lists
   * them now. An item moved on from Sprint 1 to Sprint 2 lists both, so Sprint
   * 1's numbers still count it as planned and not finished.
   */
  sprints?: SprintRef[];
  /**
   * When the item joined or left a sprint, oldest first, from Jira's change
   * history. Used to tell the work planned at a sprint's start from work added
   * later. Empty when Jira sent no history.
   */
  sprintChanges?: SprintChange[];
  /**
   * The moment from which `sprintChanges` is complete: the item's creation when
   * Jira sent its whole history, else its oldest change sent. Null when no
   * history was read.
   */
  historyFrom?: string | null;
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
  /** Jira's own sprint id. Two teams can each have a "Sprint 24"; the id tells them apart. */
  id: string;
  /** For display only. */
  name: string;
  state: "future" | "active" | "closed";
  start: string | null;
  end: string | null;
}

/**
 * One change to an item's sprints. `jira` changes list Jira sprint ids;
 * `label` changes list the item's sprint labels (lower case), for boards that
 * mark sprints with labels.
 */
export interface SprintChange {
  at: string;
  kind: "jira" | "label";
  from: string[];
  to: string[];
}

export interface Snapshot {
  /** The moment the snapshot was read. Demo mode treats this as "today". */
  takenAt: string;
  source: string;
  items: WorkItem[];
  /** Older finished items, made up for the demo, so team-history rules have data. */
  history: WorkItem[];
}
