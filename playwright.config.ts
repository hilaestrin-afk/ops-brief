import { defineConfig, devices } from "@playwright/test";

/**
 * Browser tests: every screen in a real Chromium, once in light mode and once
 * in dark. They run on the saved Keel demo data and never reach Jira.
 * Run locally with `npx playwright install chromium` then `npm run test:browser`.
 */
const PORT = 3131;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "light", use: { ...devices["Desktop Chrome"], colorScheme: "light" } },
    { name: "dark", use: { ...devices["Desktop Chrome"], colorScheme: "dark" } },
  ],
  webServer: {
    // The built app, with no Jira login, so it shows the demo data.
    command: `npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}/setup`,
    reuseExistingServer: !process.env.CI,
    env: { JIRA_EMAIL: "", JIRA_API_TOKEN: "", NEXT_TELEMETRY_DISABLED: "1" },
    timeout: 60_000,
  },
});
