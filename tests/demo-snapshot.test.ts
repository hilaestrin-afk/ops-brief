import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { demoSnapshot, demoToday } from "@/demo";

const byKey = new Map(demoSnapshot.items.map((i) => [i.key, i]));

describe("Keel demo snapshot", () => {
  it("holds Keel's 99 work items, read on Dec 17, 2026", () => {
    expect(demoSnapshot.items).toHaveLength(99);
    expect(demoToday.toISOString().slice(0, 10)).toBe("2026-12-17");
  });

  it("has a team and a known status group on every item", () => {
    for (const item of demoSnapshot.items) {
      expect(item.team, item.key).toBeTruthy();
      expect(["todo", "in_progress", "done"]).toContain(item.statusCategory);
    }
  });

  it("points every parent at an item that exists", () => {
    for (const item of demoSnapshot.items) {
      if (item.parent) expect(byKey.has(item.parent), `${item.key} -> ${item.parent}`).toBe(true);
    }
  });

  it("carries the signal labels on the agreed Keel items", () => {
    const labelled = (label: string) =>
      demoSnapshot.items.filter((i) => i.labels.includes(label)).map((i) => i.key).sort();
    expect(labelled("escalation")).toEqual(["KAN-55", "KAN-66"]);
    expect(labelled("blocked")).toEqual(["KAN-37", "KAN-52"]);
    expect(labelled("cross-team")).toEqual(["KAN-49", "KAN-60", "KAN-61"]);
    expect(labelled("decision-needed")).toEqual(["KAN-61", "KAN-68"]);
  });

  it("gives every team at least 20 made-up finished items, all marked as made up", () => {
    const perTeam = new Map<string, number>();
    for (const item of demoSnapshot.history) {
      expect(item.synthetic).toBe(true);
      expect(item.statusCategory).toBe("done");
      expect(item.summary).toContain("made up for the demo");
      perTeam.set(item.team!, (perTeam.get(item.team!) ?? 0) + 1);
    }
    expect(perTeam.size).toBe(12);
    for (const count of perTeam.values()) expect(count).toBeGreaterThanOrEqual(20);
  });

  it("contains no emails, web addresses or account ids", () => {
    const text = readFileSync("src/demo/keel-snapshot.json", "utf8");
    expect(text).not.toMatch(/@[a-z0-9-]+\./i);
    expect(text).not.toMatch(/https?:\/\//);
    expect(text).not.toMatch(/accountId/);
  });
});
