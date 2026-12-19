/**
 * The shape of ops-brief.config.yaml.
 *
 * Every value has a default, so a company only writes what differs for them.
 * The file is checked against this shape when the app starts; anything that
 * doesn't fit stops the app with a plain message (see ./errors.ts).
 *
 * Objects are strict: an unknown key (usually a typo) is an error, not
 * silently ignored.
 */
import { z } from "zod";

function isTimeZone(name: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: name });
    return true;
  } catch {
    return false;
  }
}

const percent = z.number().min(0).max(1000);
const days = z.number().int().min(0).max(3650);
const labels = (fallback: string[]) => z.array(z.string().min(1)).default(() => [...fallback]);
const labelList = labels([]);

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, { message: "must be a date written as YYYY-MM-DD" });

/** Where Ops Brief reads from. Secrets never go here. */
const jiraSchema = z.strictObject({
  /** Your Jira Cloud address, e.g. https://your-company.atlassian.net */
  site: z
    .url({ protocol: /^https$/, message: "must be a full https:// address, like https://your-company.atlassian.net" })
    .refine((u) => {
      const url = new URL(u);
      return url.username === "" && url.password === "" && (url.pathname === "/" || url.pathname === "");
    }, { message: "must be just the site address, with no path or login in it" })
    .optional(),
  /** Project keys to read, e.g. [KAN, PAY]. */
  projects: z.array(z.string().regex(/^[A-Z][A-Z0-9_]{1,9}$/, { message: "must be Jira project keys in capitals, like KAN" })).default([]),
  /** Optional extra JQL that narrows what is read, e.g. 'component != Legacy'. */
  extra_filter: z.string().default(""),
  /** Finished items older than this are left out (they only feed team history). */
  history_days: days.default(90),
});

const teamsSchema = z.strictObject({
  /**
   * Where an item's team comes from: a Jira field, the first component, a
   * label like team-payments, or the project (each project key is one team).
   */
  source: z.enum(["field", "component", "label", "project"]).default("field"),
  /** The Jira field name to read when source is "field". */
  field: z.string().default("Team"),
  /** The label prefix to read when source is "label", e.g. team-payments. */
  label_prefix: z.string().default("team-"),
  /** Optional: the only team names the app accepts (also used for the team filter). */
  list: labelList,
});

const sprintDates = z.strictObject({
  label: z.string().min(1),
  start: isoDate,
  end: isoDate,
});

const sprintsSchema = z.strictObject({
  /** auto: real Jira sprints when the board has them, otherwise sprint labels. */
  source: z.enum(["auto", "jira", "labels"]).default("auto"),
  label_prefix: z.string().default("sprint-"),
  /** Dates for each sprint label, used when sprints come from labels. */
  dates: z.array(sprintDates).default([]),
  /**
   * How to find the work planned at a sprint's start.
   * history: from each item's change history (the right answer for real teams).
   * listed: the work a sprint lists now counts as planned from its start. Only
   * for data imported or made up after the sprint began, like the Keel demo.
   */
  scope_at_start: z.enum(["history", "listed"]).default("history"),
});

const fieldsSchema = z.strictObject({
  start_date: z.string().default("Start date"),
  due_date: z.string().default("Due date"),
  /** A field or label prefix where an objective's owner sets On track / At risk / Off track. Empty means not used. */
  owner_call: z.string().default(""),
  /** The story points field's name. Empty looks for "Story Points" or "Story point estimate". */
  story_points: z.string().default(""),
});

const signalsSchema = z.strictObject({
  escalation: z
    .strictObject({
      labels: labels(["escalation"]),
      /** Without the label, an item is raised when it meets this many conditions. */
      min_conditions: z.number().int().min(1).max(4).default(2),
      /** One condition: this many items or more are waiting on it. */
      waiting_on_count: z.number().int().min(1).default(3),
      /** One condition: this priority. */
      top_priorities: labels(["Highest"]),
      /** One condition: a date fixed outside the team, e.g. a customer commitment or an audit. */
      fixed_date_labels: labels(["fixed-date"]),
    })
    .prefault({}),
  blocked: z
    .strictObject({
      labels: labels(["blocked", "blocks-rollout"]),
      statuses: labels(["Blocked"]),
      note_after_days: days.default(3),
      escalate_after_days: days.default(5),
    })
    .prefault({}),
  cross_team: z
    .strictObject({
      labels: labels(["cross-team"]),
      min_dependencies: z.number().int().min(1).default(2),
    })
    .prefault({}),
  decision_needed: z.strictObject({ labels: labels(["decision-needed"]) }).prefault({}),
  /** Moves a flagged item up the list; not a section of its own. */
  customer_impact: z
    .strictObject({ labels: labels(["customer-reported", "early-adopter-feedback"]) })
    .prefault({}),
});

const rulesSchema = z.strictObject({
  at_risk: z.strictObject({ due_within_days: days.default(7) }).prefault({}),
  stuck: z
    .strictObject({
      watch_percentile: percent.max(100).default(70),
      stuck_percentile: percent.max(100).default(85),
      min_history: z.number().int().min(1).default(20),
      fallback_days: days.default(7),
      in_review_days: days.default(5),
      in_review_statuses: labels(["In Review"]),
    })
    .prefault({}),
  brief: z
    .strictObject({
      max_flags_per_team: z.number().int().min(1).max(20).default(3),
      order: z
        .array(z.enum(["escalation", "blocked", "at_risk", "stuck", "watch"]))
        .default(["escalation", "blocked", "at_risk", "stuck", "watch"]),
    })
    .prefault({}),
  sprint_health: z
    .strictObject({
      measure: z.enum(["items", "points"]).default("items"),
      behind_points: percent.default(20),
      on_track_min: percent.default(80),
      concern_below: percent.default(65),
      trend_sprints: z.number().int().min(1).max(10).default(3),
    })
    .prefault({}),
  okrs: z
    .strictObject({
      objective_type: z.string().default("Epic"),
      /** points: each child item weighs its story points, and one with none counts as 1. items: every child counts the same. */
      measure: z.enum(["points", "items"]).default("points"),
      at_risk_points: percent.default(15),
      watch_points: percent.default(10),
      weeks_behind: z.number().int().min(1).max(12).default(2),
    })
    .prefault({}),
  rollouts: z
    .strictObject({
      phases: z
        .array(z.strictObject({ label: z.string().min(1), name: z.string().min(1) }))
        .default([
          { label: "phase-testing", name: "Testing" },
          { label: "phase-internal-release", name: "Internal release" },
          { label: "phase-early-adopters", name: "Early adopters" },
          { label: "phase-ga", name: "GA" },
          { label: "phase-ga-with-exceptions", name: "GA with exceptions" },
        ]),
      flag_labels: labels(["feature-flag"]),
      cleanup_labels: labels(["stale-flag-cleanup"]),
      /** Phase labels that mean the rollout reached GA, which starts the cleanup clock. */
      ga_labels: labels(["phase-ga", "phase-ga-with-exceptions"]),
      cleanup_due_days: days.default(30),
    })
    .prefault({}),
});

/**
 * Sections kept empty on purpose, so later features (weekly digest, AI
 * summaries, saved history, login) can add settings without breaking
 * anyone's existing file.
 */
const reservedSection = z.strictObject({}).prefault({});

export const configSchema = z.strictObject({
  /** The name shown at the top of the brief. */
  title: z.string().min(1).max(80).default("Ops Brief"),
  /** Decides what "today" is for every rule, e.g. Asia/Jerusalem or America/New_York. */
  time_zone: z
    .string()
    .refine(isTimeZone, { message: "must be a time zone name like Europe/London or America/New_York" })
    .default("UTC"),
  jira: jiraSchema.prefault({}),
  teams: teamsSchema.prefault({}),
  sprints: sprintsSchema.prefault({}),
  fields: fieldsSchema.prefault({}),
  signals: signalsSchema.prefault({}),
  rules: rulesSchema.prefault({}),
  digest: reservedSection,
  ai: reservedSection,
  history: reservedSection,
  login: reservedSection,
});

export type OpsBriefConfig = z.infer<typeof configSchema>;
