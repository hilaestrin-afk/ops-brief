/**
 * Open issues: what needs a push this week.
 *
 * One plain function. It takes the items, the finished history, the settings
 * and today's date, and returns every open item that a rule flags, with the
 * reasons. It reads nothing and changes nothing.
 *
 * The rules, in the plan's words:
 * - Escalation: the escalation label, or 2 or more of: top priority, blocked,
 *   a fixed outside date, 3 or more items waiting on it. Being blocked for 5
 *   days or more also raises it.
 * - Blocked: a blocked label, a Blocked status, or an open "is blocked by"
 *   link. Noted after 3 days, escalated at 5.
 * - At risk: overdue, or due within 7 days and not started.
 * - Watch and Stuck: in progress longer than 70% (Watch) or 85% (Stuck) of
 *   what the team's finished items took. Teams with fewer than 20 finished
 *   items use "no status change for 7 days" instead. In Review for more than
 *   5 days is also Watch.
 * - Cross-team: the cross-team label, or 2 or more open dependencies on
 *   other teams.
 * - Decision needed: the decision-needed label.
 */
import type { OpsBriefConfig } from "../config/schema";
import type { WorkItem } from "../domain/types";
import { daysBetween, finishedOn, localDate, percentile, plural, shortDate } from "./dates";
import type { Flag, FlaggedItem } from "./types";

export interface OpenIssuesInput {
  items: WorkItem[];
  /** Finished items, the team history that Watch and Stuck learn from. */
  history: WorkItem[];
  config: OpsBriefConfig;
  /** Today's date in the company's time zone, YYYY-MM-DD. */
  today: string;
}

/** Relations that mean "this item waits on that one". */
const WAITS_ON = ["is blocked by", "depends on"];
/** Relations that mean "that item waits on this one". */
const BLOCKS = ["blocks", "is depended on by"];

const lower = (values: string[]) => new Set(values.map((v) => v.toLowerCase()));
const hasAny = (item: WorkItem, wanted: Set<string>) => item.labels.some((l) => wanted.has(l.toLowerCase()));
const matching = (item: WorkItem, wanted: Set<string>) => item.labels.filter((l) => wanted.has(l.toLowerCase()));

/** How many whole days a team's finished items took, from start to done. */
export function cycleDays(item: WorkItem, timeZone: string): number | null {
  const finished = finishedOn(item, timeZone);
  if (!finished) return null;
  const start = item.startDate ?? localDate(item.created, timeZone);
  const days = daysBetween(start, finished);
  return days >= 0 ? days : null;
}

export interface TeamHistory {
  finished: number;
  watchDays: number | null;
  stuckDays: number | null;
}

/** The 70th and 85th percentile cycle times per team, or nulls when a team has too little history. */
export function teamHistory(history: WorkItem[], config: OpsBriefConfig): Map<string, TeamHistory> {
  const { watch_percentile, stuck_percentile, min_history } = config.rules.stuck;
  const byTeam = new Map<string, number[]>();
  for (const item of history) {
    if (item.statusCategory !== "done" || !item.team) continue;
    const days = cycleDays(item, config.time_zone);
    if (days === null) continue;
    byTeam.set(item.team, [...(byTeam.get(item.team) ?? []), days]);
  }
  const result = new Map<string, TeamHistory>();
  for (const [team, days] of byTeam) {
    const enough = days.length >= min_history;
    result.set(team, {
      finished: days.length,
      watchDays: enough ? percentile(days, watch_percentile) : null,
      stuckDays: enough ? percentile(days, stuck_percentile) : null,
    });
  }
  return result;
}

export function evaluateOpenIssues({ items, history, config, today }: OpenIssuesInput): FlaggedItem[] {
  const tz = config.time_zone;
  const sig = config.signals;
  const rules = config.rules;

  const escalationLabels = lower(sig.escalation.labels);
  const blockedLabels = lower(sig.blocked.labels);
  const blockedStatuses = lower(sig.blocked.statuses);
  const topPriorities = lower(sig.escalation.top_priorities);
  const fixedDateLabels = lower(sig.escalation.fixed_date_labels);
  const crossTeamLabels = lower(sig.cross_team.labels);
  const decisionLabels = lower(sig.decision_needed.labels);
  const customerLabels = lower(sig.customer_impact.labels);
  const inReview = lower(rules.stuck.in_review_statuses);

  const byKey = new Map(items.map((i) => [i.key, i]));
  const isOpen = (key: string, fallback: boolean) => {
    const found = byKey.get(key);
    return found ? found.statusCategory !== "done" : fallback;
  };

  // Who waits on whom, from both sides of every link, so a link counts even if
  // only one of the two items was read.
  const waitingOn = new Map<string, Set<string>>();
  for (const item of items) {
    for (const link of item.links) {
      const relation = link.relation.toLowerCase();
      if (BLOCKS.includes(relation) && isOpen(link.key, link.open)) {
        waitingOn.set(item.key, (waitingOn.get(item.key) ?? new Set()).add(link.key));
      }
      if (WAITS_ON.includes(relation) && item.statusCategory !== "done" && isOpen(link.key, link.open)) {
        waitingOn.set(link.key, (waitingOn.get(link.key) ?? new Set()).add(item.key));
      }
    }
  }

  const histories = teamHistory(history, config);
  const flagged: FlaggedItem[] = [];

  for (const item of items) {
    if (item.statusCategory === "done") continue;
    const flags: Flag[] = [];
    const sinceStatusChange = item.statusChangedAt ? daysBetween(localDate(item.statusChangedAt, tz), today) : null;

    // Blocked.
    const blockedBy = item.links.filter(
      (l) => WAITS_ON.includes(l.relation.toLowerCase()) && isOpen(l.key, l.open),
    );
    const blockedReasons: string[] = [];
    for (const label of matching(item, blockedLabels)) blockedReasons.push(`Labelled ${label}.`);
    if (blockedStatuses.has(item.status.toLowerCase())) blockedReasons.push(`Status is ${item.status}.`);
    for (const link of blockedBy) blockedReasons.push(`Waiting on ${link.key}, which is still open.`);
    const blocked = blockedReasons.length > 0;
    // Jira doesn't say when a label was added, so the days count from the last status change.
    const blockedDays = blocked ? (sinceStatusChange ?? 0) : 0;
    if (blocked) {
      if (blockedDays >= sig.blocked.note_after_days) {
        blockedReasons.push(`Blocked for ${plural(blockedDays, "day")}, counted from its last status change.`);
      } else {
        blockedReasons.push(blockedDays === 0 ? "Blocked since today." : `Blocked for ${plural(blockedDays, "day")} so far.`);
      }
      flags.push({ kind: "blocked", reasons: blockedReasons });
    }

    // Escalation.
    const escalationReasons: string[] = [];
    for (const label of matching(item, escalationLabels)) escalationReasons.push(`Labelled ${label}.`);
    const conditions: string[] = [];
    if (item.priority && topPriorities.has(item.priority.toLowerCase())) conditions.push(`${item.priority} priority`);
    const otherTeamBlocker = blockedBy.find((l) => {
      const other = byKey.get(l.key);
      return other?.team && item.team && other.team !== item.team;
    });
    if (otherTeamBlocker) conditions.push(`blocked by another team (${otherTeamBlocker.key})`);
    else if (blocked) {
      // Name the label only when it says more than "blocked" itself.
      const named = matching(item, blockedLabels).filter((l) => l.toLowerCase() !== "blocked");
      conditions.push(named.length ? `blocked (${named.join(", ")})` : "blocked");
    }
    const fixed = matching(item, fixedDateLabels);
    if (fixed.length) conditions.push(`a fixed outside date (${fixed.join(", ")})`);
    const waiting = waitingOn.get(item.key)?.size ?? 0;
    if (waiting >= sig.escalation.waiting_on_count) conditions.push(`${waiting} items waiting on it`);
    if (conditions.length >= sig.escalation.min_conditions) {
      escalationReasons.push(`Meets ${conditions.length} escalation conditions: ${conditions.join(", ")}.`);
    }
    if (blocked && blockedDays >= sig.blocked.escalate_after_days) {
      escalationReasons.push(`Blocked for ${blockedDays} days, past the ${sig.blocked.escalate_after_days}-day limit.`);
    }
    if (escalationReasons.length) flags.push({ kind: "escalation", reasons: escalationReasons });

    // At risk.
    if (item.dueDate) {
      const daysLeft = daysBetween(today, item.dueDate);
      if (daysLeft < 0) {
        flags.push({ kind: "at_risk", reasons: [`Overdue by ${plural(-daysLeft, "day")} (due ${shortDate(item.dueDate)}).`] });
      } else if (daysLeft <= rules.at_risk.due_within_days && item.statusCategory === "todo") {
        const when = daysLeft === 0 ? "today" : `in ${plural(daysLeft, "day")}`;
        flags.push({ kind: "at_risk", reasons: [`Due ${when} (${shortDate(item.dueDate)}) and not started.`] });
      }
    }

    // Watch and Stuck: only work in progress can be stuck.
    if (item.statusCategory === "in_progress" && sinceStatusChange !== null) {
      const team = item.team ? histories.get(item.team) : undefined;
      if (team?.watchDays != null && team.stuckDays != null) {
        if (sinceStatusChange > team.stuckDays) {
          flags.push({
            kind: "stuck",
            reasons: [`In progress for ${plural(sinceStatusChange, "day")}, longer than ${rules.stuck.stuck_percentile}% of this team's finished items took (${Math.round(team.stuckDays)} days).`],
          });
        } else if (sinceStatusChange > team.watchDays) {
          flags.push({
            kind: "watch",
            reasons: [`In progress for ${plural(sinceStatusChange, "day")}, longer than ${rules.stuck.watch_percentile}% of this team's finished items took (${Math.round(team.watchDays)} days).`],
          });
        }
      } else if (sinceStatusChange >= rules.stuck.fallback_days) {
        flags.push({
          kind: "watch",
          reasons: [`No status change for ${plural(sinceStatusChange, "day")}. This team has fewer than ${rules.stuck.min_history} finished items, so the ${rules.stuck.fallback_days}-day rule is used.`],
        });
      }
      if (inReview.has(item.status.toLowerCase()) && sinceStatusChange > rules.stuck.in_review_days) {
        const reason = `${item.status} for up to ${plural(sinceStatusChange, "day")}, past the ${rules.stuck.in_review_days}-day limit.`;
        const watch = flags.find((f) => f.kind === "watch");
        if (watch) watch.reasons.push(reason);
        else if (!flags.some((f) => f.kind === "stuck")) flags.push({ kind: "watch", reasons: [reason] });
      }
    }

    // Cross-team.
    const crossReasons: string[] = matching(item, crossTeamLabels).map((l) => `Labelled ${l}.`);
    const otherTeams = blockedBy
      .map((l) => byKey.get(l.key))
      .filter((o): o is WorkItem => !!o?.team && !!item.team && o.team !== item.team);
    if (otherTeams.length >= sig.cross_team.min_dependencies) {
      crossReasons.push(`Waits on ${plural(otherTeams.length, "open item")} owned by other teams (${otherTeams.map((o) => o.key).join(", ")}).`);
    }
    if (crossReasons.length) flags.push({ kind: "cross_team", reasons: crossReasons });

    // Decision needed.
    const decision = matching(item, decisionLabels);
    if (decision.length) {
      const waited = daysBetween(localDate(item.created, tz), today);
      flags.push({ kind: "decision_needed", reasons: [`Labelled ${decision.join(", ")}, waiting ${plural(Math.max(waited, 0), "day")}.`] });
    }

    if (flags.length) {
      flagged.push({
        item,
        flags,
        customerImpact: hasAny(item, customerLabels),
        ageDays: Math.max(daysBetween(localDate(item.created, tz), today), 0),
      });
    }
  }
  return flagged;
}
