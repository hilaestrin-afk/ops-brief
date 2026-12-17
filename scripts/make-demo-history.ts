/**
 * Makes up the demo's team history: older, finished items for each Keel team.
 *
 * Keel was created on Dec 17, 2026, so it has no real history yet. The rules
 * that compare an open item with how long a team's finished items took need
 * at least 20 finished items per team. This script writes them, the same way
 * every time (fixed seed), into src/demo/keel-snapshot.json under "history".
 * Every one is marked synthetic: true and says so in its summary.
 *
 * Run: npx tsx scripts/make-demo-history.ts
 */
import { readFileSync, writeFileSync } from "node:fs";
import type { Snapshot, WorkItem } from "../src/domain/types";

const FILE = "src/demo/keel-snapshot.json";
const PER_TEAM = 24;

/** Small deterministic random numbers (mulberry32), so the file never changes between runs. */
function seeded(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DAY = 86_400_000;
const iso = (ms: number) => new Date(ms).toISOString();
const dateOnly = (ms: number) => iso(ms).slice(0, 10);

const snapshot = JSON.parse(readFileSync(FILE, "utf8")) as Snapshot;
const teams = [...new Set(snapshot.items.map((i) => i.team).filter((t): t is string => Boolean(t)))].sort();
const random = seeded(20261217);

const history: WorkItem[] = [];
let n = 0;
for (const team of teams) {
  const short = team.replace(/^Keel /, "");
  // Each team has its own typical pace, between about 3 and 9 days per item.
  const pace = 3 + random() * 6;
  for (let i = 1; i <= PER_TEAM; i++) {
    n++;
    // Mostly close to the team's pace, with a long tail, like real cycle times.
    const cycleDays = Math.max(1, Math.round(pace * (0.4 + random() * 1.2) + (random() < 0.15 ? random() * 12 : 0)));
    const resolved = Date.UTC(2026, 8, 1) + Math.floor(random() * 100) * DAY + 10 * 3_600_000;
    const started = resolved - cycleDays * DAY;
    history.push({
      key: `HIST-${String(n).padStart(3, "0")}`,
      summary: `Earlier ${short} work item ${i} (made up for the demo)`,
      type: random() < 0.6 ? "Task" : "Feature",
      status: "Done",
      statusCategory: "done",
      priority: random() < 0.2 ? "High" : "Medium",
      labels: [],
      parent: null,
      team,
      startDate: dateOnly(started),
      dueDate: null,
      created: iso(started - 2 * DAY),
      updated: iso(resolved),
      statusChangedAt: iso(resolved),
      resolvedAt: iso(resolved),
      links: [],
      synthetic: true,
    });
  }
}

writeFileSync(FILE, JSON.stringify({ ...snapshot, history }, null, 1) + "\n");
console.log(`Wrote ${history.length} made-up history items for ${teams.length} teams to ${FILE}`);
