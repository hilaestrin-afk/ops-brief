/**
 * Reads the settings file from disk: OPS_BRIEF_CONFIG, or ./ops-brief.config.yaml.
 * Used only in live mode and by the setup check; demo mode never reads files.
 */
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import type { OpsBriefConfig } from "./schema";
import { ConfigError } from "./errors";
import { parseConfig } from "./load";

export const DEFAULT_CONFIG_FILE = "ops-brief.config.yaml";

export function loadConfig(file = process.env.OPS_BRIEF_CONFIG ?? DEFAULT_CONFIG_FILE): OpsBriefConfig {
  const fullPath = path.resolve(/*turbopackIgnore: true*/ process.cwd(), file);
  if (!existsSync(fullPath)) {
    throw new ConfigError(
      [`No settings file at ${file}. Copy ops-brief.config.example.yaml to ${DEFAULT_CONFIG_FILE} and set your Jira site and projects.`],
      file,
    );
  }
  return parseConfig(readFileSync(fullPath, "utf8"), file);
}
