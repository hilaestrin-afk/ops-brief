/**
 * Every worked example in the plan, on the saved Keel snapshot of Dec 17, 2026.
 * If one of these fails, the brief would tell a reader something the plan
 * says it shouldn't.
 */
import { describe, expect, it } from "vitest";
import { demoConfig, demoSnapshot, demoToday } from "@/demo";
import { runRules } from "@/rules";

const config = demoConfig();
const run = (now = demoToday) => runRules({ items: demoSnapshot.items, history: demoSnapshot.history, config, now });
const result = run();
const flagsOf = (key: string) => result.flagged.find((f) => f.item.key === key)?.flags ?? [];
const kindsOf = (key: string) => flagsOf(key).map((f) => f.kind).sort();

describe("the plan's worked examples on Keel", () => {
  it("judges from Dec 17 in Keel's own time zone", () => {
    expect(result.today).toBe("2026-12-17");
  });

  it("KAN-66 is Blocked and raised as an escalation", () => {
    expect(kindsOf("KAN-66")).toEqual(["blocked", "escalation"]);
    const escalation = flagsOf("KAN-66").find((f) => f.kind === "escalation");
    expect(escalation?.reasons.join(" ")).toContain("Highest priority");
    expect(escalation?.reasons.join(" ")).toContain("blocks-rollout");
    // Blocked only since today, so not yet past the 3-day note or 5-day escalation.
    expect(flagsOf("KAN-66").find((f) => f.kind === "blocked")?.reasons).toContain("Blocked since today.");
  });

  it("KAN-59 and KAN-60 are At risk: due Dec 23 and still To Do", () => {
    for (const key of ["KAN-59", "KAN-60"]) {
      const atRisk = flagsOf(key).find((f) => f.kind === "at_risk");
      expect(atRisk?.reasons).toEqual(["Due in 6 days (Dec 23) and not started."]);
    }
  });

  it("items already in progress and due soon are not At risk", () => {
    // KAN-52 is due Dec 23 too, but it has started.
    expect(kindsOf("KAN-52")).not.toContain("at_risk");
  });

  it("flags nothing as Watch or Stuck, because every Keel item is a day old", () => {
    const kinds = result.flagged.flatMap((f) => f.flags.map((x) => x.kind));
    expect(kinds).not.toContain("watch");
    expect(kinds).not.toContain("stuck");
  });

  it("KAN-55, the customer-reported bug, is an escalation and sorts first for its team", () => {
    const entry = result.flagged.find((f) => f.item.key === "KAN-55");
    expect(entry?.customerImpact).toBe(true);
    const team = result.brief.find((t) => t.team === "Keel Endpoint Agent");
    expect(team?.shown[0]?.item.key).toBe("KAN-55");
  });

  it("shows at most 3 flags per team, escalations first", () => {
    for (const team of result.brief) expect(team.shown.length).toBeLessThanOrEqual(3);
    const detection = result.brief.find((t) => t.team === "Keel Detection Engine");
    expect(detection?.shown.map((e) => [e.item.key, e.top])).toEqual([
      ["KAN-66", "escalation"],
      ["KAN-52", "blocked"],
    ]);
  });

  it("puts Detection Engine on Watch in Sprint 1: 1 of 6 Done, about 33 points behind", () => {
    const detection = result.sprints.find((s) => s.team === "Keel Detection Engine")?.current;
    expect(detection).toMatchObject({ sprint: "sprint-1", done: 1, total: 6, health: "watch" });
    expect(Math.round(detection?.behindPoints ?? 0)).toBe(33);
    expect(detection?.reason).toContain("day 8 of 14");
  });

  it("has DevOps and SRE on track: 3 of 5 Done", () => {
    const devops = result.sprints.find((s) => s.team === "Keel DevOps and SRE")?.current;
    expect(devops).toMatchObject({ done: 3, total: 5, health: "on_track" });
  });

  it("has no finished sprints and no sprint callouts yet", () => {
    expect(result.sprints.every((s) => s.closed.length === 0 && s.callout === null)).toBe(true);
  });

  it("has KAN-6 on track: 11 of 37 story points Done (30%) with 25% of the time passed", () => {
    const kan6 = result.okrs.find((o) => o.key === "KAN-6");
    expect(kan6?.level).toBe("on_track");
    expect(kan6?.today).toMatchObject({ unit: "points", done: 11, total: 37 });
    expect(Math.round(kan6?.today?.donePct ?? 0)).toBe(30);
    expect(Math.round(kan6?.today?.timePct ?? 0)).toBe(25);
  });

  it("KAN-4 is 14 points behind but isn't flagged until it stays behind a second week", () => {
    const today = result.okrs.find((o) => o.key === "KAN-4");
    expect(Math.round(today?.today?.gapPoints ?? 0)).toBe(14);
    expect(today?.level).toBe("on_track");
    expect(today?.weeksBehind).toBe(1);
    expect(today?.reason).toContain("flagged if it's still behind next week");

    const nextWeek = run(new Date("2026-12-24T12:00:00+02:00")).okrs.find((o) => o.key === "KAN-4");
    expect(nextWeek?.level).toBe("watch");
    expect(nextWeek?.weeksBehind).toBe(2);
  });

  it("shows no owner calls, because Keel has none yet", () => {
    expect(result.okrs.every((o) => o.ownerCall === null)).toBe(true);
  });

  it("counts rollouts by phase: Testing 2, Internal release 3, Early adopters 4, GA 3, GA with exceptions 1", () => {
    expect(result.rollouts.phases.map((p) => [p.name, p.count])).toEqual([
      ["Testing", 2],
      ["Internal release", 3],
      ["Early adopters", 4],
      ["GA", 3],
      ["GA with exceptions", 1],
    ]);
  });

  it("counts 31 feature-flag items and 10 stale-flag cleanups, none overdue yet", () => {
    expect(result.rollouts.flagItems).toBe(31);
    expect(result.rollouts.cleanupItems).toBe(10);
    expect(result.rollouts.overdue).toEqual([]);
  });

  it("lists the open decisions", () => {
    expect(result.decisions.map((d) => d.item.key).sort()).toEqual(["KAN-61", "KAN-68"]);
  });
});
