/** "Copy as text": the weekly brief as plain text, from the saved Keel snapshot. */
import { describe, expect, it } from "vitest";
import { demoConfig, demoSnapshot, demoToday } from "@/demo";
import { parseConfig } from "@/config/load";
import { keelConfigText } from "@/demo/keel.config";
import { runRules } from "@/rules";
import { briefAsText } from "@/views/brief-text";
import { buildOpenIssuesView } from "@/views/open-issues";

const config = demoConfig();
const result = runRules({ items: demoSnapshot.items, history: demoSnapshot.history, config, now: demoToday });
const view = buildOpenIssuesView(result, demoSnapshot.items, config);
const text = briefAsText(view, result, config, "Dec 17, 2026");
const lines = text.split("\n");

describe("the brief as text", () => {
  it("opens with the title, date and headline", () => {
    expect(lines[0]).toBe("Keel weekly brief · Dec 17, 2026");
    expect(lines[1]).toBe("6 items need a push this week. Across 4 of 12 teams. Each one says why it's here.");
  });

  it("has a heading and a bullet for every flagged item, each with its key and reason", () => {
    expect(text).toContain("\nNeeds attention\n");
    const bullets = lines.filter((l) => /^- (Escalation|Blocked|At risk|Stuck|Watch): KAN-\d+ /.test(l));
    expect(bullets).toHaveLength(view.rows.length + view.moreRows.length);
    for (const row of [...view.rows, ...view.moreRows]) {
      expect(text).toContain(`${row.key} ${row.summary} (${row.team}). ${row.reason}`);
    }
  });

  it("adds the last 7 days and the decisions waiting", () => {
    expect(text).toContain("Last 7 days (Dec 11 to Dec 17)\n- 17 done, 34 started & still active");
    expect(text).toContain("Decisions waiting\n- KAN-61 ");
  });

  it("has no Jira links when the Jira address isn't set, as in the demo", () => {
    expect(text).not.toContain("http");
  });

  it("adds a Jira link to each line when the address is set", () => {
    const withSite = parseConfig(keelConfigText.replace(/^jira:\n/m, "jira:\n  site: https://example.atlassian.net\n"), "test");
    const r = runRules({ items: demoSnapshot.items, history: demoSnapshot.history, config: withSite, now: demoToday });
    const v = buildOpenIssuesView(r, demoSnapshot.items, withSite);
    const t = briefAsText(v, r, withSite, "Dec 17, 2026");
    expect(t).toContain("https://example.atlassian.net/browse/KAN-55");
  });
});
