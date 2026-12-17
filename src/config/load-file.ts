/**
 * Reads the settings file from disk: OPS_BRIEF_CONFIG, or ./ops-brief.config.yaml.
 * Used only in live mode and by the setup check; demo mode never reads files.
 *
 * JIRA_SITE, when set, takes the place of jira.site in the file. That lets a
 * public repo (like the Keel demo) keep its Jira address out of the code and
 * set it in the host's settings instead.
 */
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import type { OpsBriefConfig } from "./schema";
import { ConfigError } from "./errors";
import { parseConfig } from "./load";

export const DEFAULT_CONFIG_FILE = "ops-brief.config.yaml";

export function loadConfig(
  file = process.env.OPS_BRIEF_CONFIG ?? DEFAULT_CONFIG_FILE,
  env: Record<string, string | undefined> = process.env,
): OpsBriefConfig {
  const fullPath = path.resolve(/*turbopackIgnore: true*/ process.cwd(), file);
  if (!existsSync(fullPath)) {
    throw new ConfigError(
      [`No settings file at ${file}. Copy ops-brief.config.example.yaml to ${DEFAULT_CONFIG_FILE} and set your Jira site and projects.`],
      file,
    );
  }
  return parseConfig(readFileSync(fullPath, "utf8"), file, { site: env.JIRA_SITE });
}
