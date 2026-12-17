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
