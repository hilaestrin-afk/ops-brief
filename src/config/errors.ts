/**
 * Turns problems in the settings file into plain sentences.
 * The app shows these instead of crashing with a stack trace.
 */
import type { z } from "zod";

export class ConfigError extends Error {
  readonly problems: string[];

  constructor(problems: string[], source?: string) {
    super(
      `${source ? `The settings file (${source})` : "The settings file"} needs fixing:\n` +
        problems.map((p) => `  - ${p}`).join("\n"),
    );
    this.name = "ConfigError";
    this.problems = problems;
  }
}

function pathToText(path: ReadonlyArray<PropertyKey>): string {
  if (path.length === 0) return "The file";
  return path
    .map((part, i) => (typeof part === "number" ? `[${part + 1}]` : i === 0 ? String(part) : `.${String(part)}`))
    .join("");
}

/** One readable line per problem, e.g. "rules.stuck.fallback_days: expected a number, got text". */
export function describeIssues(issues: z.core.$ZodIssue[]): string[] {
  return issues.map((issue) => {
    const where = pathToText(issue.path);
    switch (issue.code) {
      case "unrecognized_keys":
        return `${where}: "${issue.keys.join('", "')}" is not a setting Ops Brief knows. Check the spelling against ops-brief.config.example.yaml.`;
      case "invalid_type":
        return `${where}: ${issue.message
          .replace(/^Invalid input: /, "")
          .replace(/received string$/, "got text")
          .replace(/received undefined$/, "it's missing")}.`;
      default:
        return `${where}: ${issue.message}.`;
    }
  });
}
