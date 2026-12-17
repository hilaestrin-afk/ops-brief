import { describe, expect, it } from "vitest";
import { runRules } from "@/rules";
import { addDays } from "@/rules/dates";
import type { WorkItem } from "@/domain/types";
import { finished, item, noon, testConfig } from "./helpers/items";

const TODAY = "2026-12-17";
const run = (items: WorkItem[], history: WorkItem[] = [], yaml = "", date = TODAY) =>
  runRules({ items, history, config: testConfig(yaml), now: noon(date) });
const kinds = (items: WorkItem[], key: string, history: WorkItem[] = []) =>
  run(items, history).flagged.find((f) => f.item.key === key)?.flags.map((f) => f.kind).sort() ?? [];

describe("blocked", () => {
  it("is noted after 3 days and escalated at 5", () => {
    const at = (date: string) =>
      run([item("A-1", { labels: ["blocked"], statusChangedAt: `${date}T09:00:00Z` })]).flagged[0]?.flags;
    expect(at("2026-12-16")?.map((f) => f.kind)).toEqual(["blocked"]);
    expect(at("2026-12-14")?.find((f) => f.kind === "blocked")?.reasons.join(" ")).toContain("Blocked for 3 days");
    expect(at("2026-12-14")?.map((f) => f.kind)).toEqual(["blocked"]);
    const five = at("2026-12-12");
    expect(five?.map((f) => f.kind)).toEqual(["blocked", "escalation"]);
    expect(five?.find((f) => f.kind === "escalation")?.reasons).toContain("Blocked for 5 days, past the 5-day limit.");
  });

  it("counts a Blocked status and an open 'is blocked by' link, but not a closed one", () => {
    expect(kinds([item("A-1", { status: "Blocked" })], "A-1")).toEqual(["blocked"]);
    const open = [item("A-1", { links: [{ relation: "is blocked by", key: "A-2", open: true }] }), item("A-2", { statusCategory: "todo" })];
    expect(kinds(open, "A-1")).toEqual(["blocked"]);
    const closed = [item("A-1", { links: [{ relation: "is blocked by", key: "A-2", open: false }] }), item("A-2", { statusCategory: "done", status: "Done" })];
    expect(kinds(closed, "A-1")).toEqual([]);
  });
});

describe("escalation", () => {
  it("is raised by the label alone", () => {
    expect(kinds([item("A-1", { labels: ["escalation"] })], "A-1")).toEqual(["escalation"]);
  });

  it("needs 2 conditions without the label", () => {
    expect(kinds([item("A-1", { priority: "Highest" })], "A-1")).toEqual([]);
    expect(kinds([item("A-1", { priority: "Highest", labels: ["fixed-date"] })], "A-1")).toEqual(["escalation"]);
  });

  it("counts 3 or more items waiting on it, from either side of the link", () => {
    const items = [
      item("A-1", { priority: "Highest", links: [{ relation: "blocks", key: "A-2", open: true }] }),
      item("A-2"),
      item("A-3", { links: [{ relation: "is blocked by", key: "A-1", open: true }] }),
      item("A-4", { links: [{ relation: "is blocked by", key: "A-1", open: true }] }),
    ];
    const escalation = run(items).flagged.find((f) => f.item.key === "A-1")?.flags.find((f) => f.kind === "escalation");
    expect(escalation?.reasons[0]).toBe("Meets 2 escalation conditions: Highest priority, 3 items waiting on it.");
  });

  it("names the other team when it's blocked by one", () => {
    const items = [
      item("A-1", { priority: "Highest", links: [{ relation: "is blocked by", key: "B-1", open: true }] }),
      item("B-1", { team: "Identity", statusCategory: "todo" }),
    ];
    const escalation = run(items).flagged[0]?.flags.find((f) => f.kind === "escalation");
    expect(escalation?.reasons[0]).toContain("blocked by another team (B-1)");
  });
});

describe("at risk", () => {
  it("flags overdue work, started or not", () => {
    const flags = run([item("A-1", { dueDate: "2026-12-15" })]).flagged[0]?.flags;
    expect(flags?.[0]).toEqual({ kind: "at_risk", reasons: ["Overdue by 2 days (due 2026-12-15)."] });
  });

  it("flags work due within 7 days only if it hasn't started", () => {
    expect(kinds([item("A-1", { statusCategory: "todo", status: "To Do", dueDate: "2026-12-24" })], "A-1")).toEqual(["at_risk"]);
    expect(kinds([item("A-1", { statusCategory: "todo", status: "To Do", dueDate: "2026-12-25" })], "A-1")).toEqual([]);
    expect(kinds([item("A-1", { dueDate: "2026-12-20" })], "A-1")).toEqual([]);
  });

  it("never flags an item with no due date as at risk", () => {
    expect(kinds([item("A-1", { statusCategory: "todo", dueDate: null })], "A-1")).toEqual([]);
  });

  it("leaves finished work alone", () => {
    expect(run([item("A-1", { status: "Done", statusCategory: "done", dueDate: "2026-12-01" })]).flagged).toEqual([]);
  });
});

describe("watch and stuck", () => {
  // 20 finished items that took 1 to 20 days: the 70th percentile is 14.3 days, the 85th 17.15.
  const history = Array.from({ length: 20 }, (_, n) => finished(`H-${n + 1}`, "Payments", n + 1));
  const started = (days: number, extra: Partial<WorkItem> = {}) =>
    item("A-1", { statusChangedAt: `${addDays(TODAY, -days)}T09:00:00Z`, ...extra });

  it("uses the team's own history", () => {
    expect(kinds([started(10)], "A-1", history)).toEqual([]);
    expect(kinds([started(15)], "A-1", history)).toEqual(["watch"]);
    expect(kinds([started(16)], "A-1", history)).toEqual(["watch"]);
    expect(kinds([started(14)], "A-1", history)).toEqual([]);
  });

  it("calls it stuck past the 85th percentile", () => {
    const flags = run([started(16, { statusChangedAt: "2026-11-29T09:00:00Z" })], history).flagged[0]?.flags;
    expect(flags?.map((f) => f.kind)).toEqual(["stuck"]);
    expect(flags?.[0]?.reasons[0]).toBe("In progress for 18 days, longer than 85% of this team's finished items took (17 days).");
  });

  it("falls back to 7 days without a status change for a team with little history", () => {
    const few = history.slice(0, 5);
    expect(kinds([started(6)], "A-1", few)).toEqual([]);
    const flags = run([started(7)], few).flagged[0]?.flags;
    expect(flags?.map((f) => f.kind)).toEqual(["watch"]);
    expect(flags?.[0]?.reasons[0]).toContain("fewer than 20 finished items, so the 7-day rule is used");
  });

  it("flags work in review for more than 5 days", () => {
    const flags = run([started(6, { status: "In Review" })], history).flagged[0]?.flags;
    expect(flags?.map((f) => f.kind)).toEqual(["watch"]);
    expect(flags?.[0]?.reasons[0]).toContain("past the 5-day limit");
  });

  it("works with any status name, because it reads Jira's status groups", () => {
    expect(kinds([started(8, { status: "Waiting for QA" })], "A-1")).toEqual(["watch"]);
    expect(run([started(30, { status: "Shipped", statusCategory: "done" })]).flagged).toEqual([]);
    expect(kinds([started(30, { status: "Backlog", statusCategory: "todo" })], "A-1")).toEqual([]);
  });
});

describe("cross-team and decisions", () => {
  it("flags 2 or more open dependencies on other teams", () => {
    const items = [
      item("A-1", {
        links: [
          { relation: "is blocked by", key: "B-1", open: true },
          { relation: "depends on", key: "C-1", open: true },
        ],
      }),
      item("B-1", { team: "Identity", statusCategory: "todo" }),
      item("C-1", { team: "Platform", statusCategory: "todo" }),
    ];
    const result = run(items);
    expect(result.crossTeam.map((f) => f.item.key)).toEqual(["A-1"]);
    expect(result.crossTeam[0]?.flags.find((f) => f.kind === "cross_team")?.reasons[0]).toBe(
      "Waits on 2 open items owned by other teams (B-1, C-1).",
    );
  });

  it("lists decisions oldest first, with how long each has waited", () => {
    const result = run([
      item("A-1", { labels: ["decision-needed"], created: "2026-12-10T09:00:00Z" }),
      item("A-2", { labels: ["decision-needed"], created: "2026-12-03T09:00:00Z" }),
      item("A-3", { labels: ["decision-needed"], status: "Done", statusCategory: "done" }),
    ]);
    expect(result.decisions.map((d) => [d.item.key, d.waitingDays])).toEqual([
      ["A-2", 14],
      ["A-1", 7],
    ]);
  });
});

describe("the brief", () => {
  it("keeps the top 3 per team, in order, with customer impact and age breaking ties", () => {
    const items = [
      item("A-1", { statusCategory: "todo", dueDate: "2026-12-18", created: "2026-12-10T09:00:00Z" }),
      item("A-2", { statusCategory: "todo", dueDate: "2026-12-18", created: "2026-12-05T09:00:00Z" }),
      item("A-3", { statusCategory: "todo", dueDate: "2026-12-18", labels: ["customer-reported"], created: "2026-12-16T09:00:00Z" }),
      item("A-4", { labels: ["blocked"] }),
      item("A-5", { labels: ["escalation"] }),
    ];
    const team = run(items).brief[0];
    expect(team?.shown.map((e) => [e.item.key, e.top])).toEqual([
      ["A-5", "escalation"],
      ["A-4", "blocked"],
      ["A-3", "at_risk"],
    ]);
    expect(team?.more.map((e) => e.item.key)).toEqual(["A-2", "A-1"]);
  });

  it("follows a company's own order and limit", () => {
    const items = [item("A-1", { labels: ["escalation"] }), item("A-2", { labels: ["blocked"] })];
    const team = run(items, [], "rules:\n  brief:\n    max_flags_per_team: 1\n    order: [blocked, escalation, at_risk, stuck, watch]\n").brief[0];
    expect(team?.shown.map((e) => e.item.key)).toEqual(["A-2"]);
    expect(team?.more.map((e) => e.item.key)).toEqual(["A-1"]);
  });

  it("puts items with no team last, under 'No team'", () => {
    const brief = run([item("A-1", { team: null, labels: ["blocked"] }), item("A-2", { team: "Zeta", labels: ["blocked"] })]).brief;
    expect(brief.map((t) => t.team)).toEqual(["Zeta", "No team"]);
  });

  it("leaves cross-team and decision flags out of the ranked brief", () => {
    const brief = run([item("A-1", { labels: ["cross-team", "decision-needed"] })]).brief;
    expect(brief).toEqual([]);
  });
});

describe("an empty project", () => {
  it("returns empty lists, not errors", () => {
    const result = run([]);
    expect(result.flagged).toEqual([]);
    expect(result.brief).toEqual([]);
    expect(result.sprints).toEqual([]);
    expect(result.okrs).toEqual([]);
    expect(result.decisions).toEqual([]);
    expect(result.rollouts.flagItems).toBe(0);
    expect(result.rollouts.phases.every((p) => p.count === 0)).toBe(true);
  });
});
