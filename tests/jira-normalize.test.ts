import { testConfig } from "./helpers/items";
import { describe, expect, it } from "vitest";
import { parseConfig } from "@/config/load";
import { mapFields, type JiraField } from "@/jira/fields";
import { categoryOf, normalizeIssue } from "@/jira/normalize";
import { KEEL_FIELDS } from "./helpers/fake-jira";

const config = parseConfig("jira: { projects: [KAN] }");
const { map } = mapFields(KEEL_FIELDS, config);

const base = {
  summary: "Ship it",
  issuetype: { name: "Task" },
  status: { name: "Code review", statusCategory: { key: "indeterminate" } },
  priority: { name: "High" },
  labels: ["blocked", "team-payments"],
  created: "2026-12-01T10:00:00.000+0000",
  updated: "2026-12-10T10:00:00.000+0000",
  statuscategorychangedate: "2026-12-05T10:00:00.000+0000",
  resolutiondate: null,
  components: [{ name: "Payments" }],
  duedate: "2026-12-20",
  customfield_10015: "2026-12-01",
  customfield_10001: { id: "t1", name: "Payments" },
  issuelinks: [
    { type: { inward: "is blocked by", outward: "blocks" }, inwardIssue: { key: "PAY-2", fields: { status: { statusCategory: { key: "new" } } } } },
    { type: { inward: "is blocked by", outward: "blocks" }, outwardIssue: { key: "PAY-3", fields: { status: { statusCategory: { key: "done" } } } } },
  ],
  customfield_10020: [
    { id: 101, name: "Sprint 1", state: "closed", startDate: "2026-11-01", endDate: "2026-11-14" },
    { id: 102, name: "Sprint 2", state: "active", startDate: "2026-11-15", endDate: "2026-11-28" },
  ],
  customfield_10016: 5,
  description: "should be dropped",
  assignee: { emailAddress: "someone@example.com" },
};

describe("turning a Jira issue into a work item", () => {
  it("with teams.source project, each project key is one team", () => {
    const byProject = parseConfig("jira: { projects: [OB, MY_APP] }\nteams: { source: project }");
    const { map: m } = mapFields(KEEL_FIELDS, byProject);
    expect(normalizeIssue({ key: "OB-12", fields: base }, m, byProject).team).toBe("OB");
    expect(normalizeIssue({ key: "MY_APP-7", fields: base }, m, byProject).team).toBe("MY_APP");
  });

  it("keeps only what the rules use", () => {
    const item = normalizeIssue({ key: "PAY-1", fields: base }, map, config);
    expect(item).toMatchObject({
      key: "PAY-1",
      type: "Task",
      status: "Code review",
      statusCategory: "in_progress",
      priority: "High",
      team: "Payments",
      startDate: "2026-12-01",
      dueDate: "2026-12-20",
      points: 5,
      sprint: { id: "102", name: "Sprint 2", state: "active" },
    });
    expect(item.links).toEqual([
      { relation: "is blocked by", key: "PAY-2", open: true },
      { relation: "blocks", key: "PAY-3", open: false },
    ]);
    expect(JSON.stringify(item)).not.toContain("someone@example.com");
    expect(JSON.stringify(item)).not.toContain("should be dropped");
  });

  it("keeps every sprint the item was in, by Jira's sprint id, not only the current one", () => {
    // Carried over from Sprint 1 to Sprint 2: Sprint 1 must still count it as planned and unfinished.
    const item = normalizeIssue({ key: "PAY-1", fields: base }, map, config);
    expect(item.sprints?.map((s) => [s.id, s.name, s.state])).toEqual([
      ["101", "Sprint 1", "closed"],
      ["102", "Sprint 2", "active"],
    ]);
  });

  it("keeps only the sprint moves from Jira's change history, and nothing about who made them", () => {
    const changelog = {
      total: 3,
      histories: [
        {
          created: "2026-11-20T09:00:00.000+0000",
          author: { emailAddress: "someone@example.com" },
          items: [{ field: "Sprint", fieldId: "customfield_10020", from: "101", fromString: "Sprint 1", to: "101, 102", toString: "Sprint 1, Sprint 2" }],
        },
        {
          created: "2026-11-03T09:00:00.000+0000",
          items: [{ field: "labels", fieldId: "labels", fromString: "blocked", toString: "blocked sprint-1" }],
        },
        { created: "2026-11-02T09:00:00.000+0000", items: [{ field: "summary", fromString: "a", toString: "b" }] },
      ],
    };
    const item = normalizeIssue({ key: "PAY-1", fields: base, changelog }, map, config);
    expect(item.sprintChanges).toEqual([
      { at: "2026-11-03T09:00:00.000+0000", kind: "label", from: [], to: ["sprint-1"] },
      { at: "2026-11-20T09:00:00.000+0000", kind: "jira", from: ["101"], to: ["101", "102"] },
    ]);
    // All 3 changes came back, so the history is complete from creation.
    expect(item.historyFrom).toBe(base.created);
    expect(JSON.stringify(item)).not.toContain("someone@example.com");
  });

  it("marks history as partial when Jira sent only the latest changes", () => {
    const changelog = { total: 250, histories: [{ created: "2026-11-20T09:00:00.000+0000", items: [] }] };
    expect(normalizeIssue({ key: "PAY-1", fields: base, changelog }, map, config).historyFrom).toBe("2026-11-20T09:00:00.000+0000");
    expect(normalizeIssue({ key: "PAY-1", fields: base }, map, config).historyFrom).toBeNull();
  });

  it("groups statuses by Jira's category, whatever they are called", () => {
    expect(categoryOf({ statusCategory: { key: "new" } })).toBe("todo");
    expect(categoryOf({ statusCategory: { key: "indeterminate" } })).toBe("in_progress");
    expect(categoryOf({ statusCategory: { key: "done" } })).toBe("done");
  });

  it("reads the team from a component or a label when the settings say so", () => {
    const byComponent = parseConfig("teams: { source: component }");
    expect(normalizeIssue({ key: "P-1", fields: base }, mapFields(KEEL_FIELDS, byComponent).map, byComponent).team).toBe("Payments");
    const byLabel = parseConfig("teams: { source: label }");
    expect(normalizeIssue({ key: "P-1", fields: base }, mapFields(KEEL_FIELDS, byLabel).map, byLabel).team).toBe("payments");
  });

  it("leaves out a team that isn't on the settings list", () => {
    const listed = parseConfig("teams: { list: [Platform] }");
    expect(normalizeIssue({ key: "P-1", fields: base }, mapFields(KEEL_FIELDS, listed).map, listed).team).toBeNull();
  });

  it("copes with an almost empty issue", () => {
    const item = normalizeIssue({ key: "X-1", fields: {} }, map, config);
    expect(item).toMatchObject({ key: "X-1", summary: "", statusCategory: "todo", team: null, links: [], sprint: null, points: null });
  });
});

describe("finding fields by name", () => {
  it("matches Keel's fields and reports each one", () => {
    const { map: m, matches } = mapFields(KEEL_FIELDS, config);
    expect(m).toEqual({ team: "customfield_10001", startDate: "customfield_10015", dueDate: "duedate", sprint: "customfield_10020", points: "customfield_10016" });
    expect(matches.every((f) => f.id)).toBe(true);
  });

  it("ignores case and spaces in names, and finds a site's own ids", () => {
    const other: JiraField[] = [
      { id: "customfield_20000", name: " team " },
      { id: "customfield_20001", name: "START DATE" },
      { id: "customfield_20002", name: "Story Points" },
    ];
    const { map: m } = mapFields(other, config);
    expect(m.team).toBe("customfield_20000");
    expect(m.startDate).toBe("customfield_20001");
    expect(m.points).toBe("customfield_20002");
    expect(m.dueDate).toBe("duedate");
  });

  it("uses the story points field named in the settings", () => {
    const fields: JiraField[] = [
      { id: "customfield_30000", name: "Story Points" },
      { id: "customfield_30001", name: "Effort" },
    ];
    const named = testConfig("fields:\n  story_points: Effort\n");
    expect(mapFields(fields, named).map.points).toBe("customfield_30001");
    expect(mapFields(fields, config).map.points).toBe("customfield_30000");
  });

  it("says when a needed field is missing", () => {
    const { matches } = mapFields([], config);
    const team = matches.find((f) => f.wanted === "Team")!;
    expect(team).toMatchObject({ id: null, optional: false });
  });
});
