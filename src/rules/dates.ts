/**
 * Calendar-day arithmetic for the rules.
 *
 * Every rule thinks in whole days in the company's own time zone (the
 * `time_zone` setting), so "due today" means the same thing to Ops Brief as it
 * does to the person reading the brief. Dates are kept as YYYY-MM-DD text.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

/** The calendar date of a moment, in the given time zone, as YYYY-MM-DD. */
export function localDate(moment: Date | string, timeZone: string): string {
  const date = typeof moment === "string" ? new Date(moment) : moment;
  // en-CA writes dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

/** Whole days from `from` to `to` (both YYYY-MM-DD). Negative when `to` is earlier. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/**
 * How far through a period `today` is, from 0 to 100. Both ends count as
 * whole days, so on the 8th day of a 14-day sprint 7 of 14 days (50%) have passed.
 */
export function shareOfTimePassed(start: string, end: string, today: string): number {
  const total = daysBetween(start, end) + 1;
  if (total <= 0) return 100;
  const passed = Math.min(Math.max(daysBetween(start, today), 0), total);
  return (passed / total) * 100;
}

/** Linear-interpolation percentile (the same method spreadsheets use for PERCENTILE). */
export function percentile(values: number[], p: number): number {
  if (values.length === 0) return Number.NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = (p / 100) * (sorted.length - 1);
  const low = Math.floor(rank);
  const high = Math.ceil(rank);
  const lowValue = sorted[low] ?? 0;
  const highValue = sorted[high] ?? lowValue;
  return lowValue + (highValue - lowValue) * (rank - low);
}

export function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

/**
 * The date an item was finished. Some Jira setups leave the resolution date
 * empty when an item moves to Done, so the last status change stands in.
 */
export function finishedOn(item: { statusCategory: string; resolvedAt: string | null; statusChangedAt: string | null }, timeZone: string): string | null {
  if (item.statusCategory !== "done") return null;
  const when = item.resolvedAt ?? item.statusChangedAt;
  return when ? localDate(when, timeZone) : null;
}

/**
 * A clock time people read, with its time zone named, so "23:05" can't be
 * mistaken for the reader's own clock: "23:05 GMT+2", or with the date
 * "Dec 19, 23:05 GMT+2".
 */
export function clockTime(moment: Date | string, timeZone: string, withDate = false): string {
  const date = typeof moment === "string" ? new Date(moment) : moment;
  return date.toLocaleString("en-US", {
    ...(withDate ? { month: "short", day: "numeric" } : {}),
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZoneName: "short",
    timeZone,
  });
}

/** "2026-12-23" becomes "Dec 23", for sentences people read. */
export function shortDate(date: string): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}
