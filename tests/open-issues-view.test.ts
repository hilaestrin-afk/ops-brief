/** The Open issues screen, built from the saved Keel snapshot of Dec 17, 2026. */
import { describe, expect, it } from "vitest";
import { demoConfig, demoSnapshot, demoToday } from "@/demo";
import { runRules } from "@/rules";
import { buildOpenIssuesView, jiraUrl, shortDate } from "@/views/open-issues";
import { parseConfig } from "@/config/load";
import { keelConfigText } from "@/demo/keel.config";

const config = demoConfig();
const result = runRules({ items: demoSnapshot.items, history: demoSnapshot.history, config, now: demoToday });
const view = buildOpenIssuesView(result, demoSnapshot.items, config);

describe("the Open issues screen on Keel", () => {
  it("leads with how many items need a push, across how many teams", () => {
    expect(view.headline).toEqual({ count: 6, rest: "items need a push this week" });
    expect(view.subline).toBe("Across 4 of 12 teams. Each one says why it's here.");
  });

  it("shows the dark number strip", () => {
    expect(view.strip.map((s) => [s.label, s.value])).toEqual([
      ["Escalations", 3],
      ["Blocked", 1],
      ["At risk", 2],
      ["Stuck or watch", 0],
      ["Decisions waiting", 2],
    ]);
  });

  it("puts escalations first, customer impact first among them", () => {
    expect(view.rows.map((r) => r.flag)).toEqual(["escalation", "escalation", "escalation", "blocked", "at_risk", "at_risk"]);
    expect(view.rows[0]?.key).toBe("KAN-55");
    expect(view.rows[0]?.customerImpact).toBe(true);
  });

  it("gives every row its reason, and its other flags", () => {
    for (const row of view.rows) expect(row.reason).not.toBe("");
    const kan66 = view.rows.find((r) => r.key === "KAN-66");
    expect(kan66?.alsoFlagged).toEqual(["Blocked"]);
    expect(view.rows.find((r) => r.key === "KAN-59")?.due).toBe("Dec 23");
  });

  it("counts the last 7 days", () => {
    expect(view.week.range).toBe("Dec 11 to Dec 17");
    expect(view.week.counts.map((c) => [c.label, c.value])).toEqual([
      ["done", 17],
      ["started & still active", 34],
      ["new", 99],
      ["overdue", 0],
    ]);
  });

  it("says what the started number counts, so it can't be misread", () => {
    expect(view.week.note).toContain("still in progress");
    expect(view.week.note).toContain("counts once, as done");
  });

  it("has no Jira links when the settings have no Jira address", () => {
    expect(view.rows.every((r) => r.url === null)).toBe(true);
  });

  it("links every flag to Jira once there is an address", () => {
    const withSite = parseConfig(keelConfigText, "test", { site: "https://example.atlassian.net" });
    const linked = buildOpenIssuesView(result, demoSnapshot.items, withSite);
    expect(linked.rows.every((r) => r.url === `https://example.atlassian.net/browse/${r.key}`)).toBe(true);
    expect(linked.week.counts[0]?.items[0]?.url).toMatch(/^https:\/\/example\.atlassian\.net\/browse\//);
  });
});

describe("small helpers", () => {
  it("writes dates the short way", () => {
    expect(shortDate("2026-12-23")).toBe("Dec 23");
    expect(shortDate("2027-01-05")).toBe("Jan 5");
  });

  it("builds a Jira link and keeps the key safe in it", () => {
    expect(jiraUrl("https://a.atlassian.net/", "KAN-1")).toBe("https://a.atlassian.net/browse/KAN-1");
    expect(jiraUrl("https://a.atlassian.net", "A B")).toBe("https://a.atlassian.net/browse/A%20B");
    expect(jiraUrl(undefined, "KAN-1")).toBeNull();
  });

  it("says plainly when nothing is flagged", () => {
    const empty = buildOpenIssuesView({ ...result, brief: [] }, demoSnapshot.items, config);
    expect(empty.headline.count).toBe(0);
    expect(empty.subline).toBe("Nothing is flagged. Every open item is moving and on time.");
  });
});
