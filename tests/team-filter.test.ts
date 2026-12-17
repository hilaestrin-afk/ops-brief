/** The team filter on Open issues, on the saved Keel snapshot. */
import { describe, expect, it } from "vitest";
import { demoConfig, demoSnapshot, demoToday } from "@/demo";
import { NO_TEAM } from "@/rules/brief";
import { runRules } from "@/rules";
import { briefAsText } from "@/views/brief-text";
import { buildOpenIssuesView } from "@/views/open-issues";
import { chosenTeam, filterByTeam, teamChoices } from "@/views/team-filter";
import { item } from "./helpers/items";

const config = demoConfig();
const items = demoSnapshot.items;
const result = runRules({ items, history: demoSnapshot.history, config, now: demoToday });
const choices = teamChoices(items);

describe("the team filter", () => {
  it("offers every Keel team, A to Z, and No team only when an item has none", () => {
    expect(choices).toHaveLength(12);
    const labels = choices.map((c) => c.label);
    expect(labels).toEqual([...labels].sort((a, b) => a.localeCompare(b)));
    expect(choices.map((c) => c.label)).not.toContain(NO_TEAM);
    expect(teamChoices([item("A-1", { team: null }), item("A-2", { team: "Zeta" })]).map((c) => c.value)).toEqual(["Zeta", NO_TEAM]);
  });

  it("reads the team from the address, and shows all teams for an empty or unknown one", () => {
    expect(chosenTeam("Keel Integrations", choices)).toBe("Keel Integrations");
    expect(chosenTeam(["Keel Integrations", "x"], choices)).toBe("Keel Integrations");
    expect(chosenTeam(undefined, choices)).toBeNull();
    expect(chosenTeam("", choices)).toBeNull();
    expect(chosenTeam("Not a team", choices)).toBeNull();
  });

  it("narrows the brief, the counts and the text to one team", () => {
    const team = "Keel Platform Core";
    const shown = filterByTeam(result, team);
    const view = buildOpenIssuesView(shown, items, config, team);
    const rows = [...view.rows, ...view.moreRows];
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.team === team)).toBe(true);
    expect(view.subline).toBe(`In ${team}. Each one says why it's here.`);
    expect(shown.decisions.every((d) => d.item.team === team)).toBe(true);
    expect(shown.lastWeek.done.every((i) => i.team === team)).toBe(true);
    const text = briefAsText(view, shown, config, "Dec 17, 2026");
    expect(text.split("\n")[0]).toBe(`Keel weekly brief · ${team} · Dec 17, 2026`);
  });

  it("says so when the chosen team has nothing flagged", () => {
    const quiet = choices.map((c) => c.value).find((t) => filterByTeam(result, t).brief.length === 0);
    expect(quiet).toBeDefined();
    const view = buildOpenIssuesView(filterByTeam(result, quiet!), items, config, quiet!);
    expect(view.subline).toBe(`Nothing is flagged in ${quiet}. Every open item is moving and on time.`);
  });

  it("leaves everything as it was with no team chosen", () => {
    expect(filterByTeam(result, null)).toBe(result);
    expect(buildOpenIssuesView(result, items, config).team).toBeNull();
  });
});
