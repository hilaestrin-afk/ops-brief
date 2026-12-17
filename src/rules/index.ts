/**
 * Every business rule in one call.
 *
 * Items and today's date in, flags with reasons out. Pure: no Jira, no clock,
 * no files. The same call runs on live Jira data and on the demo snapshot,
 * and every test drives it with a fixed date.
 */
import type { OpsBriefConfig } from "../config/schema";
import type { WorkItem } from "../domain/types";
import { buildBrief, type TeamBrief } from "./brief";
import { localDate } from "./dates";
import { evaluateDecisions, type Decision } from "./decisions";
import { lastSevenDays, type LastSevenDays } from "./last-seven-days";
import { evaluateOkrs, type OkrStatus } from "./okrs";
import { evaluateOpenIssues } from "./open-issues";
import { evaluateRollouts, type RolloutView } from "./rollouts";
import { evaluateSprintHealth, type TeamSprintHealth } from "./sprint-health";
import type { FlaggedItem } from "./types";

export interface RulesInput {
  items: WorkItem[];
  history: WorkItem[];
  config: OpsBriefConfig;
  /** The moment to judge from. Demo mode passes the snapshot's time. */
  now: Date;
}

export interface RulesResult {
  today: string;
  flagged: FlaggedItem[];
  brief: TeamBrief[];
  sprints: TeamSprintHealth[];
  okrs: OkrStatus[];
  rollouts: RolloutView;
  decisions: Decision[];
  crossTeam: FlaggedItem[];
  lastWeek: LastSevenDays;
}

export function runRules({ items, history, config, now }: RulesInput): RulesResult {
  const today = localDate(now, config.time_zone);
  const flagged = evaluateOpenIssues({ items, history, config, today });
  return {
    today,
    flagged,
    brief: buildBrief(flagged, config),
    sprints: evaluateSprintHealth(items, history, config, today),
    okrs: evaluateOkrs(items, config, today),
    rollouts: evaluateRollouts(items, config, today),
    decisions: evaluateDecisions(items, config, today),
    crossTeam: flagged.filter((f) => f.flags.some((x) => x.kind === "cross_team")),
    lastWeek: lastSevenDays(items, today, config.time_zone),
  };
}

export type { FlaggedItem, Flag, FlagKind, BriefFlagKind, Health } from "./types";
export type { TeamBrief, BriefEntry } from "./brief";
export type { TeamSprintHealth } from "./sprint-health";
export type { OkrStatus } from "./okrs";
export type { RolloutView } from "./rollouts";
export type { Decision } from "./decisions";
export type { LastSevenDays } from "./last-seven-days";
