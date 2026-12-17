/**
 * What the rules hand to the screens. Every flag carries its reasons as plain
 * sentences, so the brief can always say why an item is on it.
 */
import type { WorkItem } from "../domain/types";

/** The flags that can rank an item in the weekly brief. */
export type BriefFlagKind = "escalation" | "blocked" | "at_risk" | "stuck" | "watch";

/** Flags that get their own list instead of a rank in the brief. */
export type ListFlagKind = "cross_team" | "decision_needed";

export type FlagKind = BriefFlagKind | ListFlagKind;

export interface Flag {
  kind: FlagKind;
  /** Why the flag is there, one sentence each. */
  reasons: string[];
}

export interface FlaggedItem {
  item: WorkItem;
  flags: Flag[];
  /** The customer-impact labels it carries, which move it up the list. */
  customerImpact: boolean;
  /** Whole days since the item was created. Older breaks a tie. */
  ageDays: number;
}

/** A health call used by the team, OKR and sprint views. */
export type Health = "on_track" | "watch" | "concern";
