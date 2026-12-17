import { describe, expect, it } from "vitest";
import { demoConfig, demoSnapshot } from "@/demo";
import { createJiraHttp } from "@/jira/http";
import { checkDemo, checkLive, NO_TEAM_HELP } from "@/setup/check";
import { parseConfig } from "@/config/load";
import { createFakeJira, KEEL_FIELDS, toRawIssue } from "./helpers/fake-jira";

const site = "https://example.atlassian.net";
const issues = demoSnapshot.items.map(toRawIssue);

function live(options: Partial<Parameters<typeof createFakeJira>[0]> = {}) {
  const jira = createFakeJira({ issues, ...options });
  return { jira, http: createJiraHttp({ site, email: "a", token: "b", fetch: jira.fetch, sleep: async () => {}, maxTries: 1 }) };
}

describe("setup check", () => {
  it("explains both ways an item ends up under No team", () => {
    const items = demoSnapshot.items.map((i, n) => (n < 2 ? { ...i, team: null } : i));
    const report = checkDemo(items, demoConfig());
    expect(report.itemsWithoutTeam).toBe(2);
    expect(report.lines).toContainEqual({
      level: "warn",
      text: "2 items have no team (none set in Jira, or a name not in teams.list), so they won't show under any team.",
    });
    expect(NO_TEAM_HELP).toBe("No team set in Jira, or a team name that isn't in your settings.");
  });

  it("on the demo copy: 99 items, 12 teams, every team set", () => {
    const report = checkDemo(demoSnapshot.items, demoConfig());
    expect(report).toMatchObject({ mode: "demo", itemCount: 99, teamCount: 12, itemsWithoutTeam: 0 });
    expect(report.level).not.toBe("fail");
    const byName = Object.fromEntries(report.signals.map((s) => [s.name, s.matches]));
    expect(byName).toMatchObject({ Escalation: 2, Blocked: 3, "Cross-team": 3, "Decision needed": 2 });
    expect(report.sprints.level).toBe("ok");
  });

  it("on a Jira shaped like Keel: connects, reads 99 items and 12 teams, matches every field", async () => {
    const { http } = live();
    const config = { ...demoConfig(), jira: { ...demoConfig().jira, site } };
    const report = await checkLive(http, config);
    expect(report.connection.level).toBe("ok");
    expect(report.permissions).toEqual({ level: "ok", text: "The Jira user can only view. Good." });
    expect(report).toMatchObject({ itemCount: 99, teamCount: 12, itemsWithoutTeam: 0 });
    expect(report.fields.every((f) => f.id)).toBe(true);
    expect(report.level).not.toBe("fail");
  });

  it("on a second project shaped unlike Keel: no team set, no points field, none of the labels", async () => {
    // Like a small company-managed project: Team, Start date and Sprint exist but are empty,
    // there is no story points field, and nobody uses the signal labels yet.
    const bare = issues.map((raw) => ({
      ...raw,
      key: raw.key.replace("KAN-", "OB-"),
      fields: { ...raw.fields, labels: [], customfield_10001: null, customfield_10016: null },
    }));
    const fields = KEEL_FIELDS.filter((f) => f.id !== "customfield_10016");
    const base = parseConfig("jira: { projects: [OB] }");
    const { http } = live({ issues: bare, fields });
    const report = await checkLive(http, { ...base, jira: { ...base.jira, site } });
    expect(report.level).toBe("warn");
    expect(report.lines).toContainEqual({
      level: "warn",
      text: "None of the 99 items has a team, so the Teams screen will be empty. If your teams aren't kept where teams.source says, set it to component, label or project (one team per project) in the settings file.",
    });
    expect(report.lines).toContainEqual({
      level: "warn",
      text: 'No Story points field found (looked for "Story Points or Story point estimate"). It\'s optional with your settings, so Ops Brief works without it.',
    });
    expect(report.lines.filter((l) => l.text.includes("labels"))).toHaveLength(1);

    const byProject = parseConfig("jira: { projects: [OB] }\nteams: { source: project }");
    const again = await checkLive(live({ issues: bare, fields }).http, { ...byProject, jira: { ...byProject.jira, site } });
    expect(again).toMatchObject({ teamCount: 1, itemsWithoutTeam: 0 });
  });

  it("warns when the Jira user can change items", async () => {
    const { http } = live({ can: ["EDIT_ISSUES", "ADD_COMMENTS"] });
    const report = await checkLive(http, demoConfig());
    expect(report.permissions.level).toBe("warn");
    expect(report.permissions.text).toContain("ADD_COMMENTS, EDIT_ISSUES");
  });

  it("stops at a wrong token with a plain message and reads nothing", async () => {
    const { http, jira } = live({ intercept: () => new Response("", { status: 401 }) });
    const report = await checkLive(http, demoConfig());
    expect(report.level).toBe("fail");
    expect(report.connection.text).toBe("Can't reach Jira. Check the token and site in your settings.");
    expect(jira.requests).toHaveLength(1);
  });

  it("names a field it couldn't find", async () => {
    const { http } = live({ fields: [] });
    const report = await checkLive(http, demoConfig());
    expect(report.lines.some((l) => l.level === "fail" && l.text.includes('"Team"'))).toBe(true);
  });

  it("says which signal labels match nothing", async () => {
    const quiet = issues.map((i) => ({ ...i, fields: { ...i.fields, labels: [] as string[] } }));
    const { http } = live({ issues: quiet });
    const report = await checkLive(http, demoConfig());
    const line = report.lines.find((l) => l.text.startsWith("No items carry these labels yet"));
    expect(line?.text).toContain("Escalation (escalation)");
    expect(line?.text).toContain("Decision needed (decision-needed)");
  });
});
