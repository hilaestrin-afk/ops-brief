/**
 * /setup: the setup check as a page. Same report as `npm run setup-check`.
 * Read-only. In live mode the report is kept for 5 minutes, so reloading
 * this page doesn't send Jira a new set of requests each time.
 */
import type { Metadata } from "next";
import { ConfigError } from "@/config/errors";
import { loadConfig } from "@/config/load-file";
import { detectMode } from "@/data/mode";
import { liveHttp } from "@/data/source";
import { demoConfig, demoSnapshot } from "@/demo";
import { CACHE_MS } from "@/jira/sync";
import { checkDemo, checkLive, type CheckLevel, type SetupReport } from "@/setup/check";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Setup check · Ops Brief" };

const MARK: Record<CheckLevel, { mark: string; word: string; className: string }> = {
  ok: { mark: "✓", word: "OK", className: "" },
  warn: { mark: "◆", word: "Check", className: "self-start rounded-sm bg-at-risk px-1 text-[var(--ob-ink)]" },
  fail: { mark: "■", word: "Fix", className: "text-blocked" },
};

const VERDICT: Record<CheckLevel, string> = {
  ok: "All good. Ops Brief can read your Jira.",
  warn: "Ops Brief can read your Jira. A few things are worth a look.",
  fail: "Something needs fixing before the brief can work.",
};

let cached: { at: number; report: SetupReport } | null = null;

async function getReport(): Promise<SetupReport | { problems: string[] }> {
  const mode = detectMode();
  if (mode.kind === "misconfigured") return { problems: [mode.problem] };
  try {
    if (mode.kind === "demo") return checkDemo(demoSnapshot.items, demoConfig());
    if (cached && Date.now() - cached.at < CACHE_MS) return cached.report;
    const config = loadConfig();
    const report = await checkLive(liveHttp(config), config);
    cached = { at: Date.now(), report };
    return report;
  } catch (err) {
    if (err instanceof ConfigError) return { problems: err.problems };
    throw err;
  }
}

export default async function SetupPage() {
  const report = await getReport();

  if ("problems" in report) {
    return (
      <main id="main" className="mx-auto max-w-3xl p-8">
        <h1 className="text-xl">Setup check</h1>
        <p className="mt-2">The settings need fixing before Ops Brief can check Jira.</p>
        <ul className="mt-4 list-disc pl-6">
          {report.problems.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      </main>
    );
  }

  return (
    <main id="main" className="mx-auto max-w-3xl p-8">
      <p className="mono text-xs uppercase tracking-widest text-muted">Setup check · {report.mode} mode · read-only</p>
      <h1 className="mt-2 text-xl">
        {report.mode === "demo" && report.level === "ok" ? "All good. The demo copy reads cleanly." : VERDICT[report.level]}
      </h1>

      <dl className="mt-6 grid grid-cols-3 gap-4">
        {[
          ["Items", report.itemCount],
          ["Teams", report.teamCount],
          ["No team", report.itemsWithoutTeam],
        ].map(([label, value]) => (
          <div key={label} className="border-t border-fg pt-2">
            <dt className="text-xs uppercase tracking-widest text-muted">{label}</dt>
            <dd className="mono text-2xl">{value}</dd>
          </div>
        ))}
      </dl>

      <ul className="mt-8 border-t border-line">
        {report.lines.map((line) => {
          const m = MARK[line.level];
          return (
            <li key={line.text} className="flex gap-3 border-b border-line py-2">
              <span className={`mono w-14 shrink-0 text-xs ${m.className}`}>
                <span aria-hidden="true">{m.mark}</span> {m.word}
              </span>
              <span>{line.text}</span>
            </li>
          );
        })}
      </ul>

      <h2 className="mt-8 text-lg">Labels the rules look for</h2>
      <table className="mt-2 w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-fg text-left">
            <th className="py-2 font-semibold">Signal</th>
            <th className="py-2 font-semibold">Labels</th>
            <th className="mono py-2 text-right font-semibold">Items</th>
          </tr>
        </thead>
        <tbody>
          {report.signals.map((s) => (
            <tr key={s.name} className="border-b border-line">
              <td className="py-2">{s.name}</td>
              <td className="mono py-2 text-xs">{s.labels.join(", ")}</td>
              <td className="mono py-2 text-right">{s.matches}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
