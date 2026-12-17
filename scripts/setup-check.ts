/**
 * npm run setup-check
 *
 * Checks that Ops Brief can read your Jira and prints what it found.
 * Read-only: it changes nothing in Jira. Exits with 1 if something must be
 * fixed before the brief can work, so it can run in CI or a deploy step.
 */
import { ConfigError } from "../src/config/errors";
import { loadConfig } from "../src/config/load-file";
import { detectMode } from "../src/data/mode";
import { liveHttp } from "../src/data/source";
import { demoConfig, demoSnapshot } from "../src/demo";
import { checkDemo, checkLive, type CheckLevel } from "../src/setup/check";

const MARK: Record<CheckLevel, string> = { ok: "✓", warn: "!", fail: "✗" };

async function main() {
  const mode = detectMode();
  if (mode.kind === "misconfigured") {
    console.error(`✗ ${mode.problem}`);
    return 1;
  }

  const report =
    mode.kind === "demo"
      ? checkDemo(demoSnapshot.items, demoConfig())
      : await (async () => {
          const config = loadConfig();
          return checkLive(liveHttp(config), config);
        })();

  console.log(`Ops Brief setup check (${report.mode} mode)\n`);
  for (const line of report.lines) console.log(`${MARK[line.level]} ${line.text}`);
  const verdict = { ok: "All good.", warn: "Works, with the warnings above.", fail: "Needs fixing before the brief can work." };
  console.log(`\n${verdict[report.level]}`);
  return report.level === "fail" ? 1 : 0;
}

main().then(
  (code) => process.exit(code),
  (err: unknown) => {
    if (err instanceof ConfigError) {
      console.error(err.message);
    } else {
      // Never print a raw error object: it could carry request details.
      console.error(`✗ ${err instanceof Error ? err.message : "The setup check failed."}`);
    }
    process.exit(1);
  },
);
