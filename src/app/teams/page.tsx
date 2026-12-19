/** Teams: each team's progress in the current sprint, with On track, Watch or Concern and the reason. */
import type { Metadata } from "next";
import Link from "next/link";
import { Bar, ScreenNotice, ScreenTop, StatusBadge, TH } from "@/components/ui";
import { loadScreen } from "@/data/screen-data";
import { buildTeamsView } from "@/views/screens";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Teams · Ops Brief" };

export default async function TeamsPage() {
  const screen = await loadScreen();
  if (!screen.ok) return <ScreenNotice title={screen.title} lines={screen.lines} />;
  const { data, result, now } = screen;
  const view = buildTeamsView(result, data.config);

  return (
    <main id="main" className="mx-auto max-w-5xl px-5 py-8 md:px-8">
      <ScreenTop screen="Teams" data={data} now={now} headline={view.headline} subline={view.subline} />
      {view.scopeNote && <p className="mt-2 text-sm text-muted">{view.scopeNote}</p>}

      <p className="mono mt-6 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
        <span>
          <span className="legend-fill" aria-hidden="true" /> Done
        </span>
        <span>
          <span className="legend-time" aria-hidden="true" /> Time passed
        </span>
        <span>
          <span className="legend-notice" aria-hidden="true" /> Furthest behind
        </span>
      </p>

      <div className="relative mt-4 overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">Sprint health by team, teams that need a look first</caption>
          <thead>
            <tr className="border-b-2 border-fg text-left">
              <th scope="col" className={`${TH} w-32`}>
                Health
              </th>
              <th scope="col" className={TH}>
                Team
              </th>
              <th scope="col" className={`${TH} w-48`}>
                Sprint progress
              </th>
              <th scope="col" className={TH}>
                Why
              </th>
              <th scope="col" className={`${TH} w-20 pr-0 text-right`}>
                Flagged
              </th>
            </tr>
          </thead>
          <tbody>
            {view.rows.map((row) => (
              <tr key={row.team} className="border-b border-line align-top">
                <td className="py-3 pr-3">
                  <StatusBadge badge={row.badge} />
                </td>
                <td className="py-3 pr-3 font-semibold">{row.team}</td>
                <td className="py-3 pr-3">
                  {row.bar ? (
                    <>
                      <Bar bar={row.bar} />
                      <div className="mono mt-1 text-xs text-muted">
                        {row.numbers} · {row.bar.donePct}% vs {row.bar.timePct}% time
                      </div>
                    </>
                  ) : (
                    <span className="text-muted">No sprint now</span>
                  )}
                </td>
                <td className="py-3 pr-3">
                  {row.reason}
                  {row.closed.length > 0 && <div className="mono mt-1 text-xs text-muted">Past sprints: {row.closed.join(", ")}</div>}
                </td>
                <td className="mono py-3 text-right">
                  {row.flagged > 0 ? (
                    <Link href="/" className="underline underline-offset-4">
                      {row.flagged}
                      <span className="sr-only"> flagged on Open issues</span>
                    </Link>
                  ) : (
                    <span className="text-muted">0</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="mt-8 max-w-2xl text-sm text-muted">
        A finished sprint calls a team out only when it missed the plan in each of the last {data.config.rules.sprint_health.trend_sprints} sprints, so one
        bad sprint never does. Counts are {data.config.rules.sprint_health.measure === "points" ? "story points" : "items"}.
      </p>
    </main>
  );
}
