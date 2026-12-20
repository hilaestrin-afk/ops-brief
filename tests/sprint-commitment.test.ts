/**
 * The rules behind the code review of December 2026: a sprint is judged on
 * the work planned at its start, sprints are told apart by Jira's id, and an
 * item with no estimate weighs the same on every screen.
 */
import { describe, expect, it } from "vitest";
import { runRules } from "@/rules";
import type { SprintChange, SprintRef, WorkItem } from "@/domain/types";
import { memberOn } from "@/rules/sprint-membership";
import { sprintDays } from "@/rules/sprint-health";
import { MISSING_ESTIMATE_POINTS, missingEstimates, unitFor, weightOf } from "@/rules/estimates";
import { buildOkrsView, buildTeamsView } from "@/views/screens";
import { item, noon, testConfig } from "./helpers/items";

const s1: SprintRef = { id: "101", name: "PAY Sprint 1", state: "closed", start: "2026-11-02T08:00:00.000Z", end: "2026-11-13T16:00:00.000Z" };
const s2: SprintRef = { id: "102", name: "PAY Sprint 2", state: "active", start: "2026-11-16T08:00:00.000Z", end: "2026-11-27T16:00:00.000Z" };
const before = "2026-10-20T09:00:00.000Z";

const done = (on: string): Partial<WorkItem> => ({
  status: "Done",
  statusCategory: "done",
  resolvedAt: `${on}T10:00:00.000Z`,
  statusChangedAt: `${on}T10:00:00.000Z`,
});
const open: Partial<WorkItem> = { status: "To Do", statusCategory: "todo" };

/** An item whose full history is known (made before the sprint, no changes since). */
const planned = (key: string, sprints: SprintRef[], extra: Partial<WorkItem> = {}) =>
  item(key, { created: before, historyFrom: before, sprintChanges: [], sprints, sprint: sprints[sprints.length - 1], ...extra });

const run = (items: WorkItem[], date: string, yaml = "sprints:\n  source: jira\n") =>
  runRules({ items, history: [], config: testConfig(yaml), now: noon(date) });

describe("work carried over to the next sprint", () => {
  it("stays in the sprint it was planned in, as not finished", () => {
    // 10 planned, 7 finished, 3 moved on to Sprint 2. Jira lists both sprints on the 3.
    const items = [
      ...Array.from({ length: 7 }, (_, n) => planned(`D-${n}`, [s1], done("2026-11-10"))),
      ...Array.from({ length: 3 }, (_, n) => planned(`C-${n}`, [s1, s2], open)),
    ];
    const sprint1 = run(items, "2026-11-20").sprints[0]?.closed[0];
    expect(sprint1).toMatchObject({ sprint: "PAY Sprint 1", committed: 10, finished: 7, health: "watch", estimated: false });
    expect(Math.round(sprint1?.finishedPct ?? 0)).toBe(70);
  });
});

describe("sprints with the same name", () => {
  it("are told apart by Jira's sprint id, each with its own dates", () => {
    const teamA: SprintRef = { id: "201", name: "Sprint 24", state: "closed", start: "2026-11-02", end: "2026-11-13" };
    const teamB: SprintRef = { id: "202", name: "Sprint 24", state: "closed", start: "2026-11-16", end: "2026-11-27" };
    const items = [
      planned("A-1", [teamA], { team: "Alpha", ...done("2026-11-12") }),
      planned("B-1", [teamB], { team: "Beta", ...done("2026-11-25") }),
      planned("B-2", [teamB], { team: "Beta", ...done("2026-11-26") }),
    ];
    const result = run(items, "2026-12-01");
    const beta = result.sprints.find((s) => s.team === "Beta")?.closed;
    // Judged by Team A's dates, Beta's work would look late (0%).
    expect(beta).toHaveLength(1);
    expect(beta?.[0]).toMatchObject({ sprint: "Sprint 24", committed: 2, finished: 2, finishedPct: 100 });
    expect(result.sprints.find((s) => s.team === "Alpha")?.closed[0]?.finishedPct).toBe(100);
  });
});

describe("work added after the sprint started", () => {
  const joinedLater: SprintChange[] = [{ at: "2026-11-06T09:00:00.000Z", kind: "jira", from: [], to: ["101"] }];

  it("is counted on its own and can't push completion past 100%", () => {
    const items = [
      ...Array.from({ length: 8 }, (_, n) => planned(`D-${n}`, [s1], done("2026-11-10"))),
      ...Array.from({ length: 2 }, (_, n) => planned(`O-${n}`, [s1], open)),
      ...Array.from({ length: 5 }, (_, n) => planned(`A-${n}`, [s1], { ...done("2026-11-12"), sprintChanges: joinedLater })),
    ];
    const sprint1 = run(items, "2026-11-20").sprints[0]?.closed[0];
    expect(sprint1).toMatchObject({ committed: 10, finished: 8, finishedPct: 80, added: 5, addedFinished: 5, health: "on_track" });
  });

  it("includes an item made after the sprint started, even with no history", () => {
    const items = [
      planned("P-1", [s1], done("2026-11-10")),
      item("NEW-1", { created: "2026-11-05T09:00:00.000Z", sprints: [s1], sprint: s1, ...done("2026-11-12") }),
    ];
    expect(run(items, "2026-11-20").sprints[0]?.closed[0]).toMatchObject({ committed: 1, finished: 1, added: 1 });
  });

  it("counts planned work taken out of the sprint as planned and not finished", () => {
    const removed: SprintChange[] = [{ at: "2026-11-08T09:00:00.000Z", kind: "jira", from: ["101"], to: [] }];
    const items = [planned("P-1", [s1], done("2026-11-10")), planned("P-2", [], { ...open, sprintChanges: removed })];
    // P-2 no longer lists Sprint 1, but its history shows it was planned there.
    const sprint1 = run(items, "2026-11-20").sprints[0]?.closed[0];
    expect(sprint1).toMatchObject({ committed: 2, finished: 1, removed: 1, finishedPct: 50 });
  });

  it("says when the start of a sprint had to be estimated for lack of history", () => {
    const noHistory = [item("P-1", { created: before, sprints: [s1], sprint: s1, ...done("2026-11-10") })];
    expect(run(noHistory, "2026-11-20").sprints[0]?.closed[0]?.estimated).toBe(true);
    const view = buildTeamsView(run(noHistory, "2026-11-20"));
    expect(view.subline).toContain("no Jira history");
  });

  it("works the same for sprint labels, from the labels' history", () => {
    const yaml = "sprints:\n  source: labels\n  dates:\n    - { label: sprint-1, start: 2026-11-02, end: 2026-11-13 }\n";
    const labelAdded: SprintChange[] = [{ at: "2026-11-09T09:00:00.000Z", kind: "label", from: [], to: ["sprint-1"] }];
    const items = [
      item("P-1", { created: before, historyFrom: before, sprintChanges: [], labels: ["sprint-1"], ...done("2026-11-10") }),
      item("P-2", { created: before, historyFrom: before, sprintChanges: labelAdded, labels: ["Sprint-1"], ...done("2026-11-11") }),
    ];
    expect(run(items, "2026-11-20", yaml).sprints[0]?.closed[0]).toMatchObject({ committed: 1, finished: 1, added: 1, estimated: false });
  });

  it("can take the work a sprint lists now as its plan, for made-up data like Keel's", () => {
    const yaml = "sprints:\n  source: jira\n  scope_at_start: listed\n";
    const items = [
      item("NEW-1", { created: "2026-11-05T09:00:00.000Z", historyFrom: "2026-11-05T09:00:00.000Z", sprints: [s1], sprint: s1, ...done("2026-11-12") }),
      item("NEW-2", { created: "2026-11-05T09:00:00.000Z", historyFrom: "2026-11-05T09:00:00.000Z", sprints: [s1], sprint: s1, ...open }),
    ];
    expect(run(items, "2026-11-20", yaml).sprints[0]?.closed[0]).toMatchObject({ committed: 2, finished: 1, added: 0, finishedPct: 50 });
    // With history, both joined after the start, so there is no plan to judge.
    expect(run(items, "2026-11-20").sprints[0]?.closed).toEqual([]);
  });

  it("says so on the Teams screen when a sprint's plan is the work it lists now", () => {
    const listed = testConfig("sprints:\n  source: jira\n  scope_at_start: listed\n");
    const result = runRules({ items: [planned("P-1", [s1])], history: [], config: listed, now: noon("2026-11-20") });
    expect(buildTeamsView(result, listed).scopeNote).toContain("the work the sprint lists now");
    expect(buildTeamsView(result, testConfig()).scopeNote).toBeNull();
  });

  it("rates on the commitment: 80% or more is on track, with no upper limit", () => {
    const config = testConfig();
    expect(config.rules.sprint_health).not.toHaveProperty("on_track_max");
  });
});

describe("sprint membership on a day", () => {
  const key = { kind: "jira" as const, id: "101" };

  it("uses the state before the first change it knows of", () => {
    const moved = item("P-1", {
      created: before,
      historyFrom: before,
      sprints: [],
      sprintChanges: [{ at: "2026-11-08T09:00:00.000Z", kind: "jira", from: ["101"], to: [] }],
    });
    expect(memberOn(moved, key, "2026-11-02", "UTC")).toEqual({ member: true, estimated: false });
    expect(memberOn(moved, key, "2026-11-08", "UTC")).toEqual({ member: false, estimated: false });
  });

  it("treats a change on the sprint's first day as part of the plan", () => {
    const firstDay = item("P-1", {
      created: before,
      historyFrom: before,
      sprints: [s1],
      sprintChanges: [{ at: "2026-11-02T15:00:00.000Z", kind: "jira", from: [], to: ["101"] }],
    });
    expect(memberOn(firstDay, key, "2026-11-02", "UTC").member).toBe(true);
  });

  it("marks the answer as an estimate before the oldest change Jira sent", () => {
    const partial = item("P-1", { created: before, historyFrom: "2026-11-10T00:00:00.000Z", sprints: [s1], sprintChanges: [] });
    expect(memberOn(partial, key, "2026-11-02", "UTC")).toEqual({ member: true, estimated: true });
    expect(memberOn(partial, key, "2026-11-12", "UTC")).toEqual({ member: true, estimated: false });
  });
});

describe("a Jira sprint's first and last day", () => {
  it("counts a two-week sprint that ends at the hour it started as 14 days", () => {
    // Wednesday 10:00 to Wednesday 10:00, Tel Aviv time.
    expect(sprintDays("2026-12-09T08:00:00.000Z", "2026-12-23T08:00:00.000Z", "Asia/Jerusalem")).toEqual({
      start: "2026-12-09",
      end: "2026-12-22",
    });
  });

  it("gives the changeover day to the next sprint only", () => {
    const a = sprintDays("2026-12-09T08:00:00.000Z", "2026-12-23T08:00:00.000Z", "Asia/Jerusalem");
    const b = sprintDays("2026-12-23T08:00:00.000Z", "2027-01-06T08:00:00.000Z", "Asia/Jerusalem");
    expect(a.end < b.start).toBe(true);
  });

  it("keeps the end day of a sprint that ends later in the day than it started", () => {
    expect(sprintDays(s1.start!, s1.end!, "UTC")).toEqual({ start: "2026-11-02", end: "2026-11-13" });
  });

  it("stays 14 days across a clock change", () => {
    // Israel moves its clocks forward on Mar 26, 2027, so this sprint is an hour short of 14 days.
    expect(sprintDays("2027-03-17T08:00:00.000Z", "2027-03-31T07:00:00.000Z", "Asia/Jerusalem").end).toBe("2027-03-30");
  });

  it("uses bare dates as they are", () => {
    expect(sprintDays("2026-11-16", "2026-11-27", "UTC")).toEqual({ start: "2026-11-16", end: "2026-11-27" });
  });
});

describe("items with no estimate", () => {
  const withPoints = item("E-1", { points: 5 });
  const zero = item("E-2", { points: 0 });
  const none = item("E-3", { points: null });

  it("weigh the same on every screen: no estimate is 1 point, an estimate of 0 is 0", () => {
    expect(MISSING_ESTIMATE_POINTS).toBe(1);
    expect([withPoints, zero, none].map((i) => weightOf(i, "points"))).toEqual([5, 0, 1]);
    expect([withPoints, zero, none].map((i) => weightOf(i, "items"))).toEqual([1, 1, 1]);
    const missing = missingEstimates([withPoints, zero, none]);
    expect(missing).toMatchObject({ missing: 1, total: 3 });
    expect(missing.pct).toBeCloseTo(33.3, 1);
    expect(unitFor("points", [none])).toBe("items");
  });

  it("give Teams and OKRs the same picture of the same items", () => {
    const yaml = "sprints:\n  source: jira\nrules:\n  sprint_health:\n    measure: points\n";
    const epic = item("OKR-1", { type: "Epic", startDate: "2026-11-16", dueDate: "2026-11-27", statusCategory: "in_progress" });
    const children = [
      planned("K-1", [s2], { parent: "OKR-1", points: 5, ...done("2026-11-17") }),
      planned("K-2", [s2], { parent: "OKR-1", points: null, ...open }),
    ];
    const result = run([epic, ...children], "2026-11-18", yaml);
    const team = result.sprints.find((s) => s.team === "Payments")?.current;
    const okr = result.okrs.find((o) => o.key === "OKR-1")?.today;
    expect([team?.done, team?.total]).toEqual([5, 6]);
    expect([okr?.done, okr?.total]).toEqual([5, 6]);

    // Both screens say how much rests on the rule.
    expect(buildTeamsView(result).subline).toContain("1 of 2 sprint items has no estimate, and each counts as 1 point.");
    expect(buildOkrsView(result, [epic, ...children], testConfig(yaml)).subline).toContain(
      "1 of 2 child items has no estimate, and each counts as 1 point.",
    );
  });
});
