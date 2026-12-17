/** An item's key and name: one link into Jira when the address is set, plain text when not. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { demoSnapshot, demoToday } from "@/demo";
import { parseConfig } from "@/config/load";
import { keelConfigText } from "@/demo/keel.config";
import { ItemName } from "@/components/ui";
import { runRules } from "@/rules";
import { buildDecisionsView } from "@/views/screens";

const html = (url: string | null) => renderToStaticMarkup(createElement(ItemName, { keyText: "KAN-61", summary: "Pick the queue", url }));

describe("item names", () => {
  it("are one link to the item in Jira, opening in a new tab", () => {
    const out = html("https://example.atlassian.net/browse/KAN-61");
    expect(out.match(/<a /g)).toHaveLength(1);
    expect(out).toContain('href="https://example.atlassian.net/browse/KAN-61"');
    expect(out).toContain('target="_blank"');
    expect(out).toContain('rel="noreferrer noopener"');
    expect(out).toMatch(/<a [^>]*>.*KAN-61.*Pick the queue.*opens Jira in a new tab.*<\/a>/);
  });

  it("are plain text when the Jira address isn't set", () => {
    expect(html(null)).not.toContain("<a ");
    expect(html(null)).toContain("Pick the queue");
  });

  it("on the Decisions screen point at each item in Jira once the address is set", () => {
    const config = parseConfig(keelConfigText.replace(/^jira:\n/m, "jira:\n  site: https://example.atlassian.net/\n"), "test");
    const result = runRules({ items: demoSnapshot.items, history: demoSnapshot.history, config, now: demoToday });
    const view = buildDecisionsView(result, config);
    expect(view.rows.map((r) => r.url)).toEqual([
      "https://example.atlassian.net/browse/KAN-61",
      "https://example.atlassian.net/browse/KAN-68",
    ]);
  });
});
