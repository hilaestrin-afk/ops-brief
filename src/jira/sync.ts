/**
 * Keeps a fresh copy of the items without asking Jira on every page view.
 *
 * - Within 5 minutes of the last read, the saved copy is used as is.
 * - After that, only items changed since the last read (minus one minute of
 *   overlap, for clocks that disagree) are fetched and merged in.
 * - Once a day, everything is read again from scratch, which also drops
 *   items that were deleted or moved out of the search.
 * - If Jira fails, the last good copy is shown with a plain note saying how
 *   old it is and why. Only when there has never been a good read does the
 *   error reach the page.
 *
 * Two page views at once share one read instead of starting two.
 */
import type { OpsBriefConfig } from "../config/schema";
import type { WorkItem } from "../domain/types";
import { discoverFields, type FieldMap, type FieldMatch } from "./fields";
import { JiraError, type JiraErrorKind, type JiraHttp } from "./http";
import { readItems } from "./reader";

export const CACHE_MS = 5 * 60_000;
export const FULL_RELOAD_MS = 24 * 60 * 60_000;
const OVERLAP_MS = 60_000;
/** After Jira fails, wait this long before asking again. */
export const RETRY_AFTER_FAILURE_MS = 60_000;
/** Refresh reads Jira again before the 5 minutes are up, but never more often than this. */
export const MIN_REFRESH_GAP_MS = 30_000;

export interface StaleNote {
  kind: JiraErrorKind;
  /** When the copy being shown was read. */
  since: string;
}

export interface LiveData {
  items: WorkItem[];
  takenAt: string;
  fields: FieldMatch[];
  stale: StaleNote | null;
}

export interface SyncOptions {
  http: JiraHttp;
  config: OpsBriefConfig;
  now?: () => Date;
}

/** The plain sentence shown above the brief when the copy is old. */
export function staleMessage(note: StaleNote, timeZone?: string): string {
  const time = new Date(note.since).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone });
  if (note.kind === "auth" || note.kind === "network" || note.kind === "not_found" || note.kind === "forbidden") {
    return `Showing data from ${time}. Can't reach Jira. Check the token and site in your settings.`;
  }
  if (note.kind === "rate_limited") return `Showing data from ${time}. Jira asked us to slow down. Trying again shortly.`;
  return `Showing data from ${time}. Jira didn't answer.`;
}

export function createSync({ http, config, now = () => new Date() }: SyncOptions) {
  let items = new Map<string, WorkItem>();
  let fieldMap: FieldMap | null = null;
  let fieldMatches: FieldMatch[] = [];
  let lastReadAt: number | null = null;
  let lastFullAt: number | null = null;
  let stale: StaleNote | null = null;
  let lastFailedAt: number | null = null;
  let inFlight: Promise<LiveData> | null = null;

  const snapshot = (): LiveData => ({
    items: [...items.values()].sort((a, b) => a.key.localeCompare(b.key, "en", { numeric: true })),
    takenAt: new Date(lastReadAt ?? now().getTime()).toISOString(),
    fields: fieldMatches,
    stale,
  });

  async function refresh(): Promise<LiveData> {
    const start = now().getTime();
    try {
      if (!fieldMap) ({ map: fieldMap, matches: fieldMatches } = await discoverFields(http, config));
      const full = lastReadAt === null || lastFullAt === null || start - lastFullAt >= FULL_RELOAD_MS;
      if (full) {
        const fresh = await readItems(http, config, fieldMap);
        items = new Map(fresh.map((i) => [i.key, i]));
        lastFullAt = start;
      } else {
        const minutes = (start - (lastReadAt as number) + OVERLAP_MS) / 60_000;
        for (const item of await readItems(http, config, fieldMap, { changedWithinMinutes: minutes })) {
          items.set(item.key, item);
        }
      }
      lastReadAt = start;
      stale = null;
      return snapshot();
    } catch (err) {
      if (lastReadAt === null) throw err;
      const kind: JiraErrorKind = err instanceof JiraError ? err.kind : "unavailable";
      stale = { kind, since: new Date(lastReadAt).toISOString() };
      lastFailedAt = start;
      return snapshot();
    }
  }

  const start = () =>
    (inFlight ??= refresh().finally(() => {
      inFlight = null;
    }));

  return {
    async get(): Promise<LiveData> {
      const t = now().getTime();
      if (lastReadAt !== null && stale === null && t - lastReadAt < CACHE_MS) return snapshot();
      if (stale !== null && lastFailedAt !== null && t - lastFailedAt < RETRY_AFTER_FAILURE_MS) return snapshot();
      return start();
    },

    /**
     * The Refresh button: read Jira now instead of waiting for the 5 minutes
     * to pass. Still never more often than MIN_REFRESH_GAP_MS, and not
     * while Jira is in its wait after a failure, so the button can't be used
     * to flood Jira.
     */
    async refreshNow(): Promise<LiveData> {
      const t = now().getTime();
      if (lastReadAt !== null && t - lastReadAt < MIN_REFRESH_GAP_MS) return snapshot();
      if (stale !== null && lastFailedAt !== null && t - lastFailedAt < RETRY_AFTER_FAILURE_MS) return snapshot();
      return start();
    },
  };
}
