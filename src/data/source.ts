/**
 * Where the brief's items come from: the saved Keel snapshot in demo mode,
 * or Jira itself in live mode. The screens call getBriefData() and never
 * need to know which.
 */
import type { OpsBriefConfig } from "../config/schema";
import { ConfigError } from "../config/errors";
import { loadConfig } from "../config/load-file";
import { demoConfig, demoSnapshot } from "../demo";
import type { WorkItem } from "../domain/types";
import { createJiraHttp } from "../jira/http";
import { createSync, type StaleNote } from "../jira/sync";
import { detectMode } from "./mode";

export interface BriefData {
  mode: "demo" | "live";
  config: OpsBriefConfig;
  items: WorkItem[];
  history: WorkItem[];
  takenAt: string;
  stale: StaleNote | null;
}

type Env = Record<string, string | undefined>;

/** The placeholder in ops-brief.config.example.yaml. */
const EXAMPLE_SITE_HOST = "your-company.atlassian.net";

/** Builds the Jira client from the settings file and the two environment variables. */
export function liveHttp(config: OpsBriefConfig, env: Env = process.env) {
  if (!config.jira.site) {
    throw new ConfigError(["jira.site is missing. Add your Jira address, like https://your-company.atlassian.net."]);
  }
  if (new URL(config.jira.site).hostname === EXAMPLE_SITE_HOST) {
    throw new ConfigError([
      "jira.site is still the example address. Put your own Jira address in the settings file, or in the JIRA_SITE environment variable.",
    ]);
  }
  return createJiraHttp({ site: config.jira.site, email: env.JIRA_EMAIL ?? "", token: env.JIRA_API_TOKEN ?? "" });
}

// One copy per server process, so the 5-minute cache is shared by every visitor.
let liveSync: { config: OpsBriefConfig; sync: ReturnType<typeof createSync> } | null = null;

function liveSyncFor(env: Env) {
  if (!liveSync) {
    const config = loadConfig();
    liveSync = { config, sync: createSync({ http: liveHttp(config, env), config }) };
  }
  return liveSync;
}

/**
 * The Refresh button. In live mode it asks Jira again now (at most every 30
 * seconds, see jira/sync.ts). In demo mode there is nothing to read again.
 */
export async function refreshBriefData(env: Env = process.env): Promise<void> {
  if (detectMode(env).kind !== "live") return;
  await liveSyncFor(env).sync.refreshNow();
}

export async function getBriefData(env: Env = process.env): Promise<BriefData> {
  const mode = detectMode(env);
  if (mode.kind === "misconfigured") throw new ConfigError([mode.problem]);

  if (mode.kind === "demo") {
    return {
      mode: "demo",
      config: demoConfig(),
      items: demoSnapshot.items,
      history: demoSnapshot.history,
      takenAt: demoSnapshot.takenAt,
      stale: null,
    };
  }

  const live = liveSyncFor(env);
  const data = await live.sync.get();
  return {
    mode: "live",
    config: live.config,
    items: data.items,
    // Finished items are the team history the "stuck" rule learns from.
    history: data.items.filter((i) => i.statusCategory === "done"),
    takenAt: data.takenAt,
    stale: data.stale,
  };
}

