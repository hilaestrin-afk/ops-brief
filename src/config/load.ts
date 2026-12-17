/**
 * Reads and checks the settings file.
 *
 * - parseConfig(text) checks YAML text against the fixed shape in schema.ts.
 * - loadConfig() in ./load-file.ts reads the file from disk.
 *
 * Secrets are refused here on purpose: the Jira email and token belong in
 * environment variables only, so the settings file is always safe to share.
 */
import { parse as parseYaml, YAMLParseError } from "yaml";
import { configSchema, type OpsBriefConfig } from "./schema";
import { ConfigError, describeIssues } from "./errors";

/** Key names that look like secrets. None of them may appear in the file. */
const SECRET_KEY = /(token|password|passwd|secret|api[_-]?key|credential|auth)/i;

function findSecretKeys(value: unknown, trail: string[] = []): string[] {
  if (Array.isArray(value)) return value.flatMap((v, i) => findSecretKeys(v, [...trail, String(i + 1)]));
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([key, v]) => {
      const here = [...trail, key];
      return SECRET_KEY.test(key) ? [here.join(".")] : findSecretKeys(v, here);
    });
  }
  return [];
}

/** Values set outside the file, such as the JIRA_SITE environment variable. They win over the file. */
export interface ConfigOverrides {
  site?: string;
}

export function parseConfig(text: string, source?: string, overrides: ConfigOverrides = {}): OpsBriefConfig {
  let raw: unknown;
  try {
    raw = parseYaml(text) ?? {};
  } catch (err) {
    const where = err instanceof YAMLParseError && err.linePos ? ` on line ${err.linePos[0].line}` : "";
    throw new ConfigError([`The file isn't valid YAML${where}. Check the indentation and quotes there.`], source);
  }

  if (typeof raw !== "object" || Array.isArray(raw)) {
    throw new ConfigError(["The file should be a list of settings (key: value), not a single value."], source);
  }

  const secrets = findSecretKeys(raw);
  if (secrets.length > 0) {
    throw new ConfigError(
      secrets.map(
        (key) =>
          `${key}: secrets never go in the settings file. Set JIRA_EMAIL and JIRA_API_TOKEN as environment variables instead, and remove this line.`,
      ),
      source,
    );
  }

  const site = overrides.site?.trim();
  if (site) {
    const record = raw as Record<string, unknown>;
    const jira = record.jira && typeof record.jira === "object" && !Array.isArray(record.jira) ? record.jira : {};
    raw = { ...record, jira: { ...jira, site } };
  }

  const result = configSchema.safeParse(raw);
  if (!result.success) throw new ConfigError(describeIssues(result.error.issues), source);
  return result.data;
}
