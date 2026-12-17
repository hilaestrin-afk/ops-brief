/**
 * Day 1 home page: proves the settings, the demo snapshot and the design
 * tokens work together. The real brief screens arrive on Days 3 to 5.
 */
import { detectMode } from "@/data/mode";
import { demoConfig, demoSnapshot, demoToday } from "@/demo";
import { ConfigError } from "@/config/errors";
import { statusStyles } from "@/design/status";

export const dynamic = "force-dynamic";

function Notice({ title, lines }: { title: string; lines: string[] }) {
  return (
    <main className="mx-auto max-w-3xl p-8">
      <h1 className="text-xl">{title}</h1>
      <ul className="mt-4 list-disc pl-6">
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </main>
  );
}

export default function Home() {
  const mode = detectMode();
  if (mode.kind === "misconfigured") return <Notice title="Ops Brief can't start yet" lines={[mode.problem]} />;
  if (mode.kind === "live") {
    return (
      <Notice
        title="Live mode is on its way"
        lines={["Reading Jira live arrives with the Jira reader. Unset JIRA_EMAIL and JIRA_API_TOKEN to see the demo."]}
      />
    );
  }

  let config;
  try {
    config = demoConfig();
  } catch (err) {
    if (err instanceof ConfigError) return <Notice title="The settings file needs fixing" lines={err.problems} />;
    throw err;
  }

  const items = demoSnapshot.items;
  const byTeam = new Map<string, { open: number; done: number }>();
  for (const item of items) {
    const team = item.team ?? "No team";
    const row = byTeam.get(team) ?? { open: 0, done: 0 };
    if (item.statusCategory === "done") row.done++;
    else row.open++;
    byTeam.set(team, row);
  }
  const asOf = demoToday.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

  return (
    <main className="mx-auto max-w-3xl p-8">
      <p className="mono text-xs uppercase tracking-widest text-muted">Demo · Keel as it stood on {asOf}</p>
      <h1 className="mt-2 text-xl">{config.title}</h1>
      <p className="mt-2 text-muted">
        <span className="mono">{items.length}</span> items across <span className="mono">{byTeam.size}</span> teams,
        read from a saved copy of Keel&apos;s Jira. The weekly brief screens come next.
      </p>

      <ul aria-label="Flag levels" className="mt-6 flex flex-wrap gap-2">
        {Object.entries(statusStyles).map(([level, s]) => (
          <li
            key={level}
            className="mono flex items-center gap-1 rounded-sm border border-fg px-2 py-1 text-xs"
            data-tone={s.tone}
          >
            <span aria-hidden="true">{s.mark}</span>
            {s.word}
          </li>
        ))}
      </ul>

      <table className="mt-8 w-full border-collapse text-sm">
        <caption className="sr-only">Open and done items per team</caption>
        <thead>
          <tr className="border-b border-fg text-left">
            <th className="py-2 font-semibold">Team</th>
            <th className="mono py-2 text-right font-semibold">Open</th>
            <th className="mono py-2 text-right font-semibold">Done</th>
          </tr>
        </thead>
        <tbody>
          {[...byTeam.entries()]
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([team, row]) => (
              <tr key={team} className="border-b border-line">
                <td className="py-2">{team}</td>
                <td className="mono py-2 text-right">{row.open}</td>
                <td className="mono py-2 text-right">{row.done}</td>
              </tr>
            ))}
        </tbody>
      </table>
    </main>
  );
}
