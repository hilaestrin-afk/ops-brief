import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  test: {
    include: ["tests/**/*.test.ts"],
    // Tests run only on the demo snapshot. They must never reach Jira.
    env: { JIRA_EMAIL: "", JIRA_API_TOKEN: "" },
  },
});
