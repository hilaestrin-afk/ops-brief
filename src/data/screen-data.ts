/**
 * What every screen starts from: the items (demo or live), the rules run on
 * them, and the moment they were judged from. A settings or Jira problem
 * comes back as a notice to show instead of throwing.
 */
import { ConfigError } from "../config/errors";
import { JiraError } from "../jira/http";
import { runRules, type RulesResult } from "../rules";
import { getBriefData, type BriefData } from "./source";

export type ScreenData =
  | { ok: true; data: BriefData; result: RulesResult; now: Date }
  | { ok: false; title: string; lines: string[] };

export async function loadScreen(): Promise<ScreenData> {
  let data: BriefData;
  try {
    data = await getBriefData();
  } catch (err) {
    if (err instanceof ConfigError) return { ok: false, title: "The settings need fixing", lines: err.problems };
    if (err instanceof JiraError) return { ok: false, title: "Can't show the brief yet", lines: [err.message] };
    throw err;
  }
  // Demo mode judges from the moment the snapshot was taken, so it never changes.
  const now = data.mode === "demo" ? new Date(data.takenAt) : new Date();
  const result = runRules({ items: data.items, history: data.history, config: data.config, now });
  return { ok: true, data, result, now };
}
