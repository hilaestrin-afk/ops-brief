import { describe, expect, it } from "vitest";
import { parseConfig } from "@/config/load";
import { ConfigError } from "@/config/errors";
import { liveHttp } from "@/data/source";

describe("building the live Jira client", () => {
  it("stops with a plain message when the site is still the example address", () => {
    const config = parseConfig("jira: { site: https://your-company.atlassian.net, projects: [OB] }");
    expect(() => liveHttp(config, { JIRA_EMAIL: "a", JIRA_API_TOKEN: "b" })).toThrow(ConfigError);
    expect(() => liveHttp(config, { JIRA_EMAIL: "a", JIRA_API_TOKEN: "b" })).toThrow(/still the example address/);
  });

  it("accepts a real site address", () => {
    const config = parseConfig("jira: { site: https://example.atlassian.net, projects: [OB] }");
    expect(() => liveHttp(config, { JIRA_EMAIL: "a", JIRA_API_TOKEN: "b" })).not.toThrow();
  });
});
