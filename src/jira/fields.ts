/**
 * Fit any Jira setup: find fields by name, not by id.
 *
 * Custom fields have ids like customfield_10015 that differ on every Jira
 * site. Ops Brief asks Jira for its field list once at start-up and matches
 * the names in the settings file ("Team", "Start date") to this site's ids.
 * Nothing is hard-coded to Keel.
 */
import type { OpsBriefConfig } from "../config/schema";
import type { JiraHttp } from "./http";

export interface JiraField {
  id: string;
  name: string;
  custom?: boolean;
  schema?: { type?: string; custom?: string; system?: string };
}

/** Which Jira field id holds each thing Ops Brief reads. null means "not found on this site". */
export interface FieldMap {
  team: string | null;
  startDate: string | null;
  dueDate: string | null;
  sprint: string | null;
  points: string | null;
}

export interface FieldMatch {
  /** What Ops Brief looks for, in plain words. */
  wanted: string;
  /** The field name it looked for. */
  name: string;
  /** The id it found, or null. */
  id: string | null;
  /** True when Ops Brief can do without it. */
  optional: boolean;
}

const SYSTEM_DUE_DATE = "duedate";
const POINTS_NAMES = ["Story Points", "Story point estimate"];

const norm = (s: string) => s.trim().toLowerCase();

function findByName(fields: JiraField[], name: string): JiraField | undefined {
  const wanted = norm(name);
  return fields.find((f) => norm(f.name) === wanted);
}

export function mapFields(fields: JiraField[], config: OpsBriefConfig): { map: FieldMap; matches: FieldMatch[] } {
  const usesTeamField = config.teams.source === "field";
  const team = usesTeamField ? findByName(fields, config.teams.field) : undefined;
  const start = findByName(fields, config.fields.start_date);
  // "Due date" is a built-in Jira field with the fixed id duedate.
  const due =
    norm(config.fields.due_date) === "due date"
      ? fields.find((f) => f.id === SYSTEM_DUE_DATE) ?? { id: SYSTEM_DUE_DATE, name: "Due date" }
      : findByName(fields, config.fields.due_date);
  const sprint = fields.find((f) => f.schema?.custom === "com.pyxis.greenhopper.jira:gh-sprint") ?? findByName(fields, "Sprint");
  const pointsNames = config.fields.story_points ? [config.fields.story_points] : POINTS_NAMES;
  const points = pointsNames.map((n) => findByName(fields, n)).find(Boolean);

  const map: FieldMap = {
    team: team?.id ?? null,
    startDate: start?.id ?? null,
    dueDate: due?.id ?? null,
    sprint: sprint?.id ?? null,
    points: points?.id ?? null,
  };

  const matches: FieldMatch[] = [
    ...(usesTeamField ? [{ wanted: "Team", name: config.teams.field, id: map.team, optional: false }] : []),
    { wanted: "Start date", name: config.fields.start_date, id: map.startDate, optional: true },
    { wanted: "Due date", name: config.fields.due_date, id: map.dueDate, optional: false },
    { wanted: "Sprint", name: "Sprint", id: map.sprint, optional: config.sprints.source !== "jira" },
    { wanted: "Story points", name: pointsNames.join(" or "), id: map.points, optional: config.rules.sprint_health.measure !== "points" },
  ];
  return { map, matches };
}

export async function discoverFields(http: JiraHttp, config: OpsBriefConfig) {
  const fields = await http.get<JiraField[]>("/rest/api/3/field");
  return mapFields(fields, config);
}

/** The system fields every item needs, plus whichever custom fields were found. */
export function fieldsToRequest(map: FieldMap): string[] {
  const base = [
    "summary",
    "issuetype",
    "status",
    "priority",
    "labels",
    "parent",
    "components",
    "created",
    "updated",
    "resolutiondate",
    "statuscategorychangedate",
    "issuelinks",
  ];
  const extra = [map.team, map.startDate, map.dueDate, map.sprint, map.points].filter((id): id is string => Boolean(id));
  return [...new Set([...base, ...extra])];
}
