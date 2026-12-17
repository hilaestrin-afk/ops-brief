import { describe, expect, it } from "vitest";
import { detectMode } from "@/data/mode";

describe("live or demo", () => {
  it("runs the demo with no Jira login", () => {
    expect(detectMode({})).toEqual({ kind: "demo" });
    expect(detectMode({ JIRA_EMAIL: " ", JIRA_API_TOKEN: "" })).toEqual({ kind: "demo" });
  });

  it("reads Jira live only with both the email and the token", () => {
    expect(detectMode({ JIRA_EMAIL: "viewer@example.com", JIRA_API_TOKEN: "x" })).toEqual({ kind: "live" });
  });

  it("says what's missing when only one is set", () => {
    const mode = detectMode({ JIRA_EMAIL: "viewer@example.com" });
    expect(mode.kind).toBe("misconfigured");
    if (mode.kind === "misconfigured") expect(mode.problem).toContain("JIRA_API_TOKEN");
  });

  it("never needs Jira in the test run", () => {
    expect(detectMode().kind).toBe("demo");
  });
});
