/**
 * The weekly brief: at most 3 flags per team, in a fixed order, so the page
 * stays short enough to read. Everything else is one click away under
 * "Show all".
 *
 * Order: escalation, blocked, at risk, stuck, watch (the `rules.brief.order`
 * setting). Within the same flag, customer impact comes first, then the
 * older item.
 */
import type { OpsBriefConfig } from "../config/schema";
import type { BriefFlagKind, FlaggedItem } from "./types";

export const NO_TEAM = "No team";

export interface BriefEntry extends FlaggedItem {
  /** The flag that decides where the item sits. */
  top: BriefFlagKind;
}

export interface TeamBrief {
  team: string;
  shown: BriefEntry[];
  /** Flagged items past the per-team limit, for "Show all". */
  more: BriefEntry[];
}

export function buildBrief(flagged: FlaggedItem[], config: OpsBriefConfig): TeamBrief[] {
  const order = config.rules.brief.order;
  const rank = (kind: BriefFlagKind) => order.indexOf(kind);
  const limit = config.rules.brief.max_flags_per_team;

  const byTeam = new Map<string, BriefEntry[]>();
  for (const entry of flagged) {
    const kinds = entry.flags
      .map((f) => f.kind)
      .filter((k): k is BriefFlagKind => (order as string[]).includes(k));
    if (kinds.length === 0) continue;
    const top = kinds.sort((a, b) => rank(a) - rank(b))[0] as BriefFlagKind;
    const team = entry.item.team ?? NO_TEAM;
    byTeam.set(team, [...(byTeam.get(team) ?? []), { ...entry, top }]);
  }

  return [...byTeam.entries()]
    .sort(([a], [b]) => (a === NO_TEAM ? 1 : b === NO_TEAM ? -1 : a.localeCompare(b)))
    .map(([team, entries]) => {
      const sorted = entries.sort(
        (a, b) =>
          rank(a.top) - rank(b.top) ||
          Number(b.customerImpact) - Number(a.customerImpact) ||
          b.ageDays - a.ageDays ||
          a.item.key.localeCompare(b.item.key, undefined, { numeric: true }),
      );
      return { team, shown: sorted.slice(0, limit), more: sorted.slice(limit) };
    });
}
