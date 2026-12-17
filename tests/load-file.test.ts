import { describe, expect, it } from "vitest";
import { loadConfig } from "@/config/load-file";
import { ConfigError } from "@/config/errors";

describe("finding the settings file", () => {
  it("reads a file it's pointed at", () => {
    expect(loadConfig("ops-brief.config.example.yaml").jira.projects).toEqual(["KAN"]);
  });

  it("says how to make the file when it's missing", () => {
    expect(() => loadConfig("no-such-file.yaml")).toThrow(ConfigError);
    expect(() => loadConfig("no-such-file.yaml")).toThrow(/Copy ops-brief.config.example.yaml/);
  });
});

describe("the Jira address from the host", () => {
  it("takes JIRA_SITE over the file, so a public repo needn't name the company's Jira", () => {
    const config = loadConfig("examples/keel.config.yaml", { JIRA_SITE: "https://example.atlassian.net" });
    expect(config.jira.site).toBe("https://example.atlassian.net");
  });

  it("still checks the address JIRA_SITE gives", () => {
    expect(() => loadConfig("examples/keel.config.yaml", { JIRA_SITE: "http://not-https.example" })).toThrow(ConfigError);
  });

  it("leaves the site empty when neither gives one", () => {
    expect(loadConfig("examples/keel.config.yaml", {}).jira.site).toBeUndefined();
  });
});

describe("the Keel example settings file", () => {
  it("says the same as the built-in demo settings", async () => {
    const { demoConfig } = await import("@/demo");
    expect(loadConfig("examples/keel.config.yaml", {})).toEqual(demoConfig());
  });
});
