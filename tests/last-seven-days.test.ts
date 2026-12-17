import { describe, expect, it } from "vitest";
import { lastSevenDays, WEEK_DAYS } from "@/rules/last-seven-days";
import { item } from "./helpers/items";

const today = "2026-12-17";
const keys = (list: { key: string }[]) => list.map((i) => i.key);

describe("the last 7 days strip", () => {
  it("covers today and the 6 days before it", () => {
    const week = lastSevenDays([], today, "UTC");
    expect(WEEK_DAYS).toBe(7);
    expect(week.from).toBe("2026-12-11");
    expect(week.to).toBe("2026-12-17");
  });

  it("counts items finished, started and created inside the week only", () => {
    const items = [
      item("A-1", { statusCategory: "done", status: "Done", resolvedAt: "2026-12-11T09:00:00Z", statusChangedAt: "2026-12-11T09:00:00Z" }),
      item("A-2", { statusCategory: "done", status: "Done", resolvedAt: "2026-12-10T09:00:00Z", statusChangedAt: "2026-12-10T09:00:00Z" }),
      item("A-3", { statusChangedAt: "2026-12-15T09:00:00Z" }),
      item("A-4", { statusChangedAt: "2026-12-01T09:00:00Z" }),
      item("A-5", { statusCategory: "todo", status: "To Do", created: "2026-12-16T09:00:00Z" }),
    ];
    const week = lastSevenDays(items, today, "UTC");
    expect(keys(week.done)).toEqual(["A-1"]);
    expect(keys(week.started)).toEqual(["A-3"]);
    expect(keys(week.added)).toEqual(["A-5"]);
  });

  it("counts as overdue only open items whose due date passed this week", () => {
    const items = [
      item("B-1", { dueDate: "2026-12-16" }),
      item("B-2", { dueDate: "2026-12-10" }),
      item("B-3", { dueDate: "2026-12-09" }),
      item("B-4", { dueDate: "2026-12-17" }),
      item("B-5", { dueDate: "2026-12-12", statusCategory: "done", status: "Done", resolvedAt: "2026-12-12T09:00:00Z" }),
    ];
    expect(keys(lastSevenDays(items, today, "UTC").overdue)).toEqual(["B-1", "B-2"]);
  });

  it("sorts each list by key, numbers in order", () => {
    const items = [item("C-10", { created: "2026-12-16T09:00:00Z" }), item("C-9", { created: "2026-12-16T09:00:00Z" })];
    expect(keys(lastSevenDays(items, today, "UTC").added)).toEqual(["C-9", "C-10"]);
  });
});
