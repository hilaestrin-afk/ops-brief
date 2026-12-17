/**
 * The team filter on Open issues. The rules always run on every team (an
 * escalation can depend on items in other teams), and the filter only narrows
 * what is shown. The chosen team lives in the address (?team=...), so a
 * filtered view can be shared as a link.
 */
import { NO_TEAM } from "../rules/brief";
import type { RulesResult } from "../rules";
import type { WorkItem } from "../domain/types";

export interface TeamChoice {
  /** The value in the address. */
  value: string;
  label: string;
}

const teamOf = (item: { team: string | null }) => item.team ?? NO_TEAM;

/** Every team that has items, A to Z, then "No team" if any item has none. */
export function teamChoices(items: WorkItem[]): TeamChoice[] {
  const names = [...new Set(items.map((i) => i.team).filter((t): t is string => Boolean(t)))].sort((a, b) => a.localeCompare(b));
  const choices = names.map((n) => ({ value: n, label: n }));
  if (items.some((i) => !i.team)) choices.push({ value: NO_TEAM, label: NO_TEAM });
  return choices;
}

/** The team in the address, or null for all teams (also when the name isn't one of the choices). */
export function chosenTeam(param: string | string[] | undefined, choices: TeamChoice[]): string | null {
  const value = Array.isArray(param) ? param[0] : param;
  if (!value) return null;
  return choices.some((c) => c.value === value) ? value : null;
}

/** The rules' result, narrowed to one team's items. */
export function filterByTeam(result: RulesResult, team: string | null): RulesResult {
  if (team === null) return result;
  const mine = <T extends { team: string | null }>(x: T) => teamOf(x) === team;
  const week = result.lastWeek;
  return {
    ...result,
    flagged: result.flagged.filter((f) => mine(f.item)),
    brief: result.brief.filter((t) => t.team === team),
    decisions: result.decisions.filter((d) => mine(d.item)),
    crossTeam: result.crossTeam.filter((f) => mine(f.item)),
    lastWeek: {
      ...week,
      done: week.done.filter(mine),
      started: week.started.filter(mine),
      added: week.added.filter(mine),
      overdue: week.overdue.filter(mine),
    },
  };
}
