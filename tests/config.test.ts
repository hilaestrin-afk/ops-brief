import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseConfig } from "@/config/load";
import { ConfigError } from "@/config/errors";
import { demoConfig } from "@/demo";

function problemsOf(text: string): string[] {
  try {
    parseConfig(text);
  } catch (err) {
    if (err instanceof ConfigError) return err.problems;
    throw err;
  }
  throw new Error("expected the settings to be refused");
}

describe("settings file", () => {
  it("fills every default from an empty file", () => {
    const config = parseConfig("");
    expect(config.title).toBe("Ops Brief");
    expect(config.signals.escalation.labels).toEqual(["escalation"]);
    expect(config.signals.blocked.labels).toEqual(["blocked", "blocks-rollout"]);
    expect(config.rules.stuck).toMatchObject({ watch_percentile: 70, stuck_percentile: 85, min_history: 20, fallback_days: 7 });
    expect(config.rules.brief.max_flags_per_team).toBe(3);
    expect(config.rules.okrs).toMatchObject({ at_risk_points: 15, watch_points: 10, weeks_behind: 2 });
    expect(config.rules.rollouts.cleanup_due_days).toBe(30);
    expect(config.digest).toEqual({});
    expect(config.login).toEqual({});
  });

  it("keeps defaults for everything a company didn't write", () => {
    const config = parseConfig("rules:\n  stuck:\n    fallback_days: 10\n");
    expect(config.rules.stuck.fallback_days).toBe(10);
    expect(config.rules.stuck.watch_percentile).toBe(70);
    expect(config.rules.at_risk.due_within_days).toBe(7);
  });

  it("does not share default lists between loads", () => {
    const a = parseConfig("");
    a.signals.escalation.labels.push("changed");
    expect(parseConfig("").signals.escalation.labels).toEqual(["escalation"]);
  });

  it("reads the example file exactly as shipped", () => {
    const config = parseConfig(readFileSync("ops-brief.config.example.yaml", "utf8"));
    expect(config.jira.site).toBe("https://your-company.atlassian.net");
    expect(config.jira.projects).toEqual(["KAN"]);
  });

  it("reads the Keel demo settings", () => {
    const config = demoConfig();
    expect(config.sprints.source).toBe("labels");
    expect(config.sprints.dates).toHaveLength(7);
    expect(config.sprints.dates[0]).toEqual({ label: "sprint-1", start: "2026-12-10", end: "2026-12-23" });
  });

  it("names a misspelt setting instead of ignoring it", () => {
    const problems = problemsOf("rules:\n  stuk:\n    fallback_days: 10\n");
    expect(problems[0]).toContain("rules");
    expect(problems[0]).toContain('"stuk" is not a setting');
  });

  it("explains a wrong kind of value in plain words", () => {
    const problems = problemsOf("rules:\n  stuck:\n    fallback_days: a week\n");
    expect(problems[0]).toMatch(/^rules\.stuck\.fallback_days: expected number/);
  });

  it("refuses a site address that isn't plain https", () => {
    expect(problemsOf("jira:\n  site: http://acme.atlassian.net\n")[0]).toContain("https://");
    expect(problemsOf("jira:\n  site: https://me:pw@acme.atlassian.net\n")[0]).toContain("no path or login");
  });

  it("refuses secrets anywhere in the file", () => {
    const problems = problemsOf("jira:\n  site: https://acme.atlassian.net\n  api_token: abc123\n");
    expect(problems[0]).toContain("jira.api_token");
    expect(problems[0]).toContain("secrets never go in the settings file");
  });

  it("points to the broken line when the YAML itself is broken", () => {
    expect(problemsOf("title: [unclosed\n")[0]).toMatch(/isn't valid YAML on line \d/);
  });

  it("rejects bad project keys and dates", () => {
    expect(problemsOf("jira:\n  projects: [kan]\n")[0]).toContain("project keys in capitals");
    expect(problemsOf("sprints:\n  dates:\n    - { label: sprint-1, start: 10/12/2026, end: 2026-12-23 }\n")[0]).toContain(
      "YYYY-MM-DD",
    );
  });
});
