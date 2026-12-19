/**
 * One rule for items with no estimate, used by every screen that weighs work
 * by story points (Teams and OKRs), so the same data never reads two ways.
 *
 * - An item with story points weighs its points. An estimate of 0 is an
 *   estimate, so it weighs 0.
 * - An item with no estimate weighs 1 point. Unestimated work still counts,
 *   so leaving estimates out can't make a team or an objective look done.
 * - Points are used only when at least one item has them; otherwise every
 *   item counts as 1 and the screens say "items".
 *
 * The screens also say how many items have no estimate, so a reader knows how
 * much of the number rests on this rule.
 */
import type { WorkItem } from "../domain/types";

/** What an item with no story points weighs when work is counted in points. */
export const MISSING_ESTIMATE_POINTS = 1;

export type Unit = "points" | "items";

export const hasEstimate = (item: WorkItem): boolean => typeof item.points === "number" && item.points >= 0;

/** Points when the setting asks for them and some item has them, else items. */
export function unitFor(measure: Unit, items: WorkItem[]): Unit {
  return measure === "points" && items.some(hasEstimate) ? "points" : "items";
}

export function weightOf(item: WorkItem, unit: Unit): number {
  if (unit === "items") return 1;
  return hasEstimate(item) ? (item.points as number) : MISSING_ESTIMATE_POINTS;
}

export const totalWeight = (items: WorkItem[], unit: Unit) => items.reduce((sum, i) => sum + weightOf(i, unit), 0);

export interface MissingEstimates {
  missing: number;
  total: number;
  pct: number;
}

export function missingEstimates(items: WorkItem[]): MissingEstimates {
  const missing = items.filter((i) => !hasEstimate(i)).length;
  return { missing, total: items.length, pct: items.length === 0 ? 0 : (missing / items.length) * 100 };
}
