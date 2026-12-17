/** The Teams, OKRs, Rollouts and Decisions screens, built from the saved Keel snapshot of Dec 17, 2026. */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { demoConfig, demoSnapshot, demoToday } from "@/demo";
import { runRules } from "@/rules";
import { buildDecisionsView, buildOkrsView, buildRolloutsView, buildTeamsView, waitingText } from "@/views/screens";
import { item, noon, testConfig } from "./helpers/items";

const config = demoConfig();
const result = runRules({ items: demoSnapshot.items, history: demoSnapshot.history, config, now: demoToday });

describe("Teams", () => {
  const view = buildTeamsView(result);

  it("says how many teams are behind in the sprint", () => {
    expect(view.headline).toBe("3 of 12 teams are behind");
    expect(view.subline).toContain("sprint-1");
  });

  it("puts the teams that need a look first, each with its reason", () => {
    expect(view.rows.slice(0, 3).map((r) => [r.team, r.badge.word])).toEqual([
      ["Keel Detection Engine", "Watch"],
      ["Keel Integrations", "Watch"],
      ["Keel Platform Core", "Watch"],
    ]);
    expect(view.rows[0]?.reason).toBe("1 of 6 items Done (17%) on day 8 of 14, about 33 points behind the time passed.");
    expect(view.rows.every((r) => r.reason.length > 0)).toBe(true);
  });

  it("draws lime on exactly one bar, the team furthest behind", () => {
    const lime = view.rows.filter((r) => r.bar?.notice);
    expect(lime).toHaveLength(1);
    expect(lime[0]?.team).toBe("Keel Integrations");
  });

  it("counts each team's items on the Open issues brief", () => {
    expect(view.rows.reduce((s, r) => s + r.flagged, 0)).toBe(result.brief.reduce((s, t) => s + t.shown.length + t.more.length, 0));
  });
});

describe("OKRs", () => {
  const view = buildOkrsView(result, demoSnapshot.items, config);

  it("flags nothing yet, because no objective has been behind two weeks in a row", () => {
    expect(view.headline).toBe("No objective has been behind 2 weeks in a row");
    expect(view.subline).toContain("3 are behind this week");
    expect(view.rows.every((r) => r.badge.word === "On track")).toBe(true);
  });

  it("shows the numbers next to every bar and explains the ones without a bar", () => {
    const withBar = view.rows.filter((r) => r.bar);
    const without = view.rows.filter((r) => !r.bar);
    expect(withBar.length).toBeGreaterThan(0);
    expect(without.map((r) => r.note)).toEqual(["Not started yet", "Not started yet", "Not started yet"]);
    expect(view.rows.find((r) => r.key === "KAN-11")?.gap).toBe("15 points behind");
  });

  it("keeps the owner's call apart, Not set when there is no label", () => {
    expect(view.rows.every((r) => r.ownerCall === "Not set")).toBe(true);
  });

  it("flags an objective that stays behind for two weekly checks", () => {
    const cfg = testConfig("fields:\n  owner_call: okr-\n");
    const epic = item("E-1", { type: "Epic", startDate: "2026-11-01", dueDate: "2027-01-31", labels: ["okr-off-track"] });
    const kids = [1, 2, 3, 4].map((n) => item(`C-${n}`, { parent: "E-1", created: "2026-11-01T09:00:00Z" }));
    const r = runRules({ items: [epic, ...kids], history: [], config: cfg, now: noon("2026-12-17") });
    const v = buildOkrsView(r, [epic, ...kids], cfg);
    expect(v.rows[0]?.badge.word).toBe("At risk");
    expect(v.rows[0]?.ownerCall).toBe("Off track");
    expect(v.headline).toBe("1 objective has been behind 2 weeks in a row");
  });
});

describe("Rollouts", () => {
  const view = buildRolloutsView(result, demoSnapshot.items, config);

  it("counts items in each release phase, in rollout order", () => {
    expect(view.phases.map((p) => [p.name, p.count])).toEqual([
      ["Testing", 2],
      ["Internal release", 3],
      ["Early adopters", 4],
      ["GA", 3],
      ["GA with exceptions", 1],
    ]);
    expect(view.phases.every((p) => p.items.length === p.count)).toBe(true);
  });

  it("has no flag cleanups past due on Keel, and says so", () => {
    expect(view.overdue).toEqual([]);
    expect(view.headline).toBe("13 items in rollout, no flag cleanups past due");
    expect([view.flagItems, view.cleanupItems]).toEqual([31, 10]);
  });

  it("lists a flag whose cleanup is past due, 30 days after GA", () => {
    const cfg = testConfig();
    const ga = item("F-1", {
      labels: ["phase-ga"],
      status: "Done",
      statusCategory: "done",
      resolvedAt: "2026-10-01T10:00:00Z",
      statusChangedAt: "2026-10-01T10:00:00Z",
    });
    const r = runRules({ items: [ga], history: [], config: cfg, now: noon("2026-12-17") });
    const v = buildRolloutsView(r, [ga], cfg);
    expect(v.headline).toBe("1 flag cleanup past due");
    expect(v.overdue[0]?.reason).toBe("Reached GA on 2026-10-01, so its flag cleanup was due on 2026-10-31.");
  });
});

describe("Decisions", () => {
  const view = buildDecisionsView(result, config);

  it("lists the open items waiting on a decision", () => {
    expect(view.headline).toBe("2 decisions waiting");
    expect(view.rows.map((r) => [r.key, r.waiting, r.crossTeam])).toEqual([
      ["KAN-61", "Opened today", true],
      ["KAN-68", "Opened today", false],
    ]);
  });

  it("says which label fills it when nothing is waiting", () => {
    const empty = buildDecisionsView({ ...result, decisions: [] }, config);
    expect(empty.headline).toBe("Nothing is waiting on a decision");
    expect(empty.labels).toEqual(config.signals.decision_needed.labels);
    expect(empty.labels.length).toBeGreaterThan(0);
  });

  it("words the wait in days", () => {
    expect([waitingText(0), waitingText(1), waitingText(9)]).toEqual(["Opened today", "Open 1 day", "Open 9 days"]);
  });

  it("marks a decision open a week or more, so old ones stand out", () => {
    const cfg = testConfig();
    const mk = (key: string, created: string) => item(key, { labels: ["decision-needed"], created });
    const items = [mk("D-1", "2026-12-15T09:00:00Z"), mk("D-2", "2026-12-10T09:00:00Z")];
    const r = runRules({ items, history: [], config: cfg, now: noon("2026-12-17") });
    expect(buildDecisionsView(r, cfg).rows.map((x) => [x.key, x.waiting, x.old])).toEqual([
      ["D-2", "Open 7 days", true],
      ["D-1", "Open 2 days", false],
    ]);
  });
});

describe("the screens' code", () => {
  it("never uses an inline style, which the security policy would block", () => {
    const roots = ["../src/app", "../src/components"].map((p) => path.resolve(import.meta.dirname, p));
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.name.endsWith(".tsx") && /\bstyle=\{/.test(readFileSync(full, "utf8"))) offenders.push(full);
      }
    };
    roots.forEach(walk);
    expect(offenders).toEqual([]);
  });
});
