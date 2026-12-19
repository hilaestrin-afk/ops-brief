import { describe, expect, it } from "vitest";
import { runRules } from "@/rules";
import { ConfigError } from "@/config/errors";
import { parseConfig } from "@/config/load";
import { clockTime, localDate } from "@/rules/dates";
import type { WorkItem } from "@/domain/types";
import { item, noon, testConfig } from "./helpers/items";
import { demoConfig, demoSnapshot } from "@/demo";

const LABEL_SPRINTS = `
sprints:
  source: labels
  dates:
    - { label: sprint-1, start: 2026-11-02, end: 2026-11-13 }
    - { label: sprint-2, start: 2026-11-16, end: 2026-11-27 }
    - { label: sprint-3, start: 2026-11-30, end: 2026-12-11 }
    - { label: sprint-4, start: 2026-12-14, end: 2026-12-25 }
`;

/** `planned` items in a sprint, of which `done` were finished by `doneOn`. */
function sprintItems(sprint: string, planned: number, done: number, doneOn: string, extra: Partial<WorkItem> = {}): WorkItem[] {
  return Array.from({ length: planned }, (_, n) =>
    item(`${sprint}-${n}`, {
      labels: [sprint],
      // Made before any sprint starts, so it's in the sprint from its first day.
      created: "2026-10-01T09:00:00Z",
      ...(n < done
        ? { status: "Done", statusCategory: "done", resolvedAt: `${doneOn}T10:00:00Z`, statusChangedAt: `${doneOn}T10:00:00Z` }
        : { status: "To Do", statusCategory: "todo" }),
      ...extra,
    }),
  );
}

const run = (items: WorkItem[], yaml: string, date: string) => runRules({ items, history: [], config: testConfig(yaml), now: noon(date) });

describe("sprint health after the sprint", () => {
  it("rates each finished sprint: 80% or more on track, 65-80% watch, below 65% concern", () => {
    const items = [
      ...sprintItems("sprint-1", 10, 9, "2026-11-12"),
      ...sprintItems("sprint-2", 10, 7, "2026-11-26"),
      ...sprintItems("sprint-3", 10, 5, "2026-12-10"),
    ];
    const team = run(items, LABEL_SPRINTS, "2026-12-17").sprints[0];
    expect(team?.closed.map((s) => [s.sprint, Math.round(s.finishedPct), s.health])).toEqual([
      ["sprint-1", 90, "on_track"],
      ["sprint-2", 70, "watch"],
      ["sprint-3", 50, "concern"],
    ]);
    // One good sprint in the last three, so no callout.
    expect(team?.callout).toBeNull();
  });

  it("counts only work finished by the sprint's last day", () => {
    const items = sprintItems("sprint-1", 10, 10, "2026-11-16");
    expect(run(items, LABEL_SPRINTS, "2026-12-17").sprints[0]?.closed[0]?.finished).toBe(0);
  });

  it("calls a team out only when the last 3 sprints all missed", () => {
    const items = [
      ...sprintItems("sprint-1", 10, 7, "2026-11-12"),
      ...sprintItems("sprint-2", 10, 5, "2026-11-26"),
      ...sprintItems("sprint-3", 10, 6, "2026-12-10"),
    ];
    const team = run(items, LABEL_SPRINTS, "2026-12-17").sprints[0];
    expect(team?.callout?.health).toBe("watch");
    expect(team?.callout?.reason).toBe("Finished less than 80% of the work planned at the start in each of the last 3 sprints (sprint-1 70%, sprint-2 50%, sprint-3 60%).");

    const worse = [
      ...sprintItems("sprint-1", 10, 6, "2026-11-12"),
      ...sprintItems("sprint-2", 10, 5, "2026-11-26"),
      ...sprintItems("sprint-3", 10, 4, "2026-12-10"),
    ];
    expect(run(worse, LABEL_SPRINTS, "2026-12-17").sprints[0]?.callout?.health).toBe("concern");
  });

  it("waits for 3 finished sprints before calling anyone out", () => {
    const items = [...sprintItems("sprint-2", 10, 5, "2026-11-26"), ...sprintItems("sprint-3", 10, 5, "2026-12-10")];
    expect(run(items, LABEL_SPRINTS, "2026-12-17").sprints[0]?.callout).toBeNull();
  });
});

describe("sprint health during the sprint", () => {
  it("is Watch when Done trails time passed by more than 20 points", () => {
    // Day 4 of 12: 25% of the time passed.
    const items = sprintItems("sprint-4", 10, 0, "2026-12-15");
    const current = run(items, LABEL_SPRINTS, "2026-12-17").sprints[0]?.current;
    expect(current).toMatchObject({ health: "watch", done: 0, total: 10 });
    expect(Math.round(current?.timePct ?? 0)).toBe(25);
    const fine = sprintItems("sprint-4", 10, 1, "2026-12-15");
    expect(run(fine, LABEL_SPRINTS, "2026-12-17").sprints[0]?.current?.health).toBe("on_track");
  });

  it("can count story points instead of items", () => {
    const items = [
      item("P-1", { labels: ["sprint-4"], points: 8, status: "Done", statusCategory: "done", resolvedAt: "2026-12-15T10:00:00Z" }),
      item("P-2", { labels: ["sprint-4"], points: 2, statusCategory: "todo" }),
    ];
    const current = run(items, `${LABEL_SPRINTS}\nrules:\n  sprint_health:\n    measure: points\n`, "2026-12-17").sprints[0]?.current;
    expect(current).toMatchObject({ done: 8, total: 10, health: "on_track" });
    expect(current?.reason).toContain("8 of 10 points Done");
  });

  it("reads real Jira sprints on a company-managed board", () => {
    const sprint = { id: "412", name: "PAY Sprint 12", state: "active" as const, start: "2026-12-14", end: "2026-12-25" };
    const items = [item("P-1", { sprint }), item("P-2", { sprint }), item("P-3", { sprint })];
    const team = run(items, "sprints:\n  source: auto\n", "2026-12-21").sprints[0];
    expect(team?.current).toMatchObject({ sprint: "PAY Sprint 12", total: 3, health: "watch" });
  });

  it("uses sprint labels on a team-managed board with no Jira sprints", () => {
    const items = sprintItems("sprint-4", 4, 2, "2026-12-15");
    expect(run(items, LABEL_SPRINTS.replace("source: labels", "source: auto"), "2026-12-17").sprints[0]?.current?.sprint).toBe("sprint-4");
  });
});

describe("OKRs", () => {
  const epic = (overrides: Partial<WorkItem> = {}) =>
    item("E-1", { type: "Epic", summary: "Faster checkout", startDate: "2026-12-01", dueDate: "2027-02-28", created: "2026-11-25T09:00:00Z", ...overrides });
  const children = (n: number, done = 0) =>
    Array.from({ length: n }, (_, i) =>
      item(`C-${i}`, {
        parent: "E-1",
        created: "2026-11-25T09:00:00Z",
        ...(i < done ? { status: "Done", statusCategory: "done", resolvedAt: "2026-12-02T09:00:00Z" } : {}),
      }),
    );

  it("weighs done by story points, and counts an item with no points as 1", () => {
    const [c0, c1, c2] = children(3, 1);
    const items = [epic(), { ...c0!, points: 8 }, { ...c1!, points: 3 }, { ...c2!, points: null }];
    const okr = run(items, "", "2026-12-17").okrs[0];
    expect(okr?.today).toMatchObject({ unit: "points", done: 8, total: 12 });
    expect(okr?.reason).toMatch(/^8 of 12 story points Done \(67%\)/);
  });

  it("counts items when none has points, or when the setting says items", () => {
    expect(run([epic(), ...children(4, 1)], "", "2026-12-17").okrs[0]?.today).toMatchObject({ unit: "items", done: 1, total: 4 });
    const [c0, c1] = children(2, 1);
    const pointed = [epic(), { ...c0!, points: 8 }, { ...c1!, points: 2 }];
    const okr = run(pointed, "rules:\n  okrs:\n    measure: items\n", "2026-12-17").okrs[0];
    expect(okr?.today).toMatchObject({ unit: "items", done: 1, total: 2 });
    expect(okr?.reason).toMatch(/^1 of 2 child items Done/);
  });

  it("says 'Needs a start date' instead of guessing", () => {
    // Like the plan's KAN-12 example: an epic with no start date.
    const okr = run([epic({ startDate: null }), ...children(3)], "", "2026-12-17").okrs[0];
    expect(okr).toMatchObject({ note: "Needs a start date", today: null, level: "on_track" });
  });

  it("says 'Needs a due date' and 'Has no child items' too", () => {
    expect(run([epic({ dueDate: null }), ...children(2)], "", "2026-12-17").okrs[0]?.note).toBe("Needs a due date");
    expect(run([epic()], "", "2026-12-17").okrs[0]?.note).toBe("Has no child items");
  });

  it("is At risk only when more than 15 points behind at both weekly checks", () => {
    // A 90-day epic with 0 of 4 done. Dec 10: 10 points behind (Watch band);
    // Dec 17: 18 (At risk band); Dec 24: 26 (At risk band).
    const items = [epic(), ...children(4)];
    // On Dec 17 the week before was only in the Watch band, so the milder call wins.
    expect(run(items, "", "2026-12-17").okrs[0]).toMatchObject({ level: "watch", weeksBehind: 2 });
    expect(run(items, "", "2026-12-24").okrs[0]).toMatchObject({ level: "at_risk", weeksBehind: 2 });
  });

  it("isn't flagged when it's on track", () => {
    expect(run([epic(), ...children(4, 2)], "", "2026-12-24").okrs[0]).toMatchObject({ level: "on_track", weeksBehind: 0 });
  });

  it("shows the owner's call beside the numbers, never merged", () => {
    const items = [epic({ labels: ["okr-off-track"] }), ...children(4, 4)];
    const okr = run(items, "fields:\n  owner_call: okr-\n", "2026-12-24").okrs[0];
    expect(okr).toMatchObject({ ownerCall: "off_track", level: "on_track" });
  });
});

describe("rollouts", () => {
  it("flags a stale-flag cleanup open more than 30 days, and a GA flag left more than 30 days", () => {
    const items = [
      item("F-1", { labels: ["stale-flag-cleanup"], statusCategory: "todo", created: "2026-11-10T09:00:00Z" }),
      item("F-2", { labels: ["stale-flag-cleanup"], statusCategory: "todo", created: "2026-11-20T09:00:00Z" }),
      item("F-3", { labels: ["phase-ga", "feature-flag"], status: "Done", statusCategory: "done", resolvedAt: "2026-11-01T09:00:00Z" }),
    ];
    const overdue = run(items, "", "2026-12-17").rollouts.overdue;
    expect(overdue.map((o) => [o.item.key, o.reason])).toEqual([
      ["F-3", "Reached GA on 2026-11-01, so its flag cleanup was due on 2026-12-01."],
      ["F-1", "Flag cleanup open for 37 days, past the 30-day limit."],
    ]);
  });
});

describe("time zone", () => {
  it("decides what 'today' is in the company's time zone", () => {
    // 23:30 UTC on Dec 16 is already Dec 17 in Jerusalem.
    const late = new Date("2026-12-16T23:30:00Z");
    expect(localDate(late, "UTC")).toBe("2026-12-16");
    expect(localDate(late, "Asia/Jerusalem")).toBe("2026-12-17");
    const result = runRules({ items: demoSnapshot.items, history: demoSnapshot.history, config: demoConfig(), now: late });
    expect(result.today).toBe("2026-12-17");
  });

  it("names the time zone on every clock time people read", () => {
    const at = "2026-12-19T21:05:00Z";
    expect(clockTime(at, "Asia/Jerusalem", true)).toBe("Dec 19, 23:05 GMT+2");
    expect(clockTime(at, "UTC")).toBe("21:05 UTC");
  });

  it("refuses a time zone it doesn't know, in plain words", () => {
    try {
      parseConfig("time_zone: Mars/Olympus\n");
      throw new Error("expected the settings to be refused");
    } catch (err) {
      expect((err as ConfigError).problems?.[0]).toMatch(/^time_zone: must be a time zone name like Europe\/London or America\/New_York/);
    }
  });
});
