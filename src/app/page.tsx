/**
 * Open issues: the weekly brief. What needs a push this week, across every
 * team, and why.
 *
 * Built on the server on each visit (data is cached for 5 minutes in live
 * mode), so the browser gets finished HTML and never talks to Jira. It works
 * with JavaScript switched off: "Show all" and the Last 7 days lists are plain
 * disclosure widgets, and Refresh is a plain form.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { ConfigError } from "@/config/errors";
import { getBriefData, type BriefData } from "@/data/source";
import { JiraError } from "@/jira/http";
import { staleMessage } from "@/jira/sync";
import { runRules } from "@/rules";
import { CopyText } from "@/components/copy-text";
import { ItemName, TeamFilter, UpdatedAt } from "@/components/ui";
import { chosenTeam, filterByTeam, teamChoices, type TeamChoice } from "@/views/team-filter";
import { briefAsText } from "@/views/brief-text";
import { buildOpenIssuesView, type AttentionRow, type OpenIssuesView, type WeekCount } from "@/views/open-issues";
import { asOfDate } from "@/views/screens";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Open issues · Ops Brief" };

/** The only values the address bar may set; anything else is ignored. */
const REFRESH_NOTES = {
  done: "Checked Jira. The brief below is current to the time shown.",
  limited: "Refresh was pressed a lot just now, so it's resting for a minute. The brief below is current to the time shown.",
  failed: "Jira didn't answer the refresh. The brief below is the last good copy.",
} as const;
type RefreshNote = keyof typeof REFRESH_NOTES;

function isRefreshNote(value: unknown): value is RefreshNote {
  return typeof value === "string" && Object.hasOwn(REFRESH_NOTES, value);
}

function Notice({ title, lines, setupLink = false }: { title: string; lines: string[]; setupLink?: boolean }) {
  return (
    <main id="main" className="mx-auto max-w-3xl p-8">
      <h1 className="text-xl">{title}</h1>
      <ul className="mt-4 list-disc pl-6">
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      {setupLink && (
        <p className="mt-4">
          <Link href="/setup" className="underline underline-offset-4">
            Open the setup check
          </Link>{" "}
          to see what Ops Brief could read.
        </p>
      )}
    </main>
  );
}


function FlagBadge({ row }: { row: AttentionRow }) {
  return (
    <span className="flag mono" data-tone={row.tone}>
      <span aria-hidden="true">{row.mark}</span> {row.word}
    </span>
  );
}

const TH = "mono py-2 pr-3 text-xs font-semibold uppercase tracking-widest";

function AttentionTable({ rows, caption }: { rows: AttentionRow[]; caption: string }) {
  return (
    <div className="relative overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b-2 border-fg text-left">
            <th scope="col" className={`${TH} w-32`}>
              Status
            </th>
            <th scope="col" className={TH}>
              Item
            </th>
            <th scope="col" className={`${TH} hidden md:table-cell`}>
              Team
            </th>
            <th scope="col" className={TH}>
              Why it&apos;s here
            </th>
            <th scope="col" className={`${TH} w-20 pr-0 text-right`}>
              Due
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key} className="border-b border-line align-top">
              <td className="py-3 pr-3">
                <FlagBadge row={row} />
              </td>
              <td className="py-3 pr-3">
                <ItemName keyText={row.key} summary={row.summary} url={row.url} />
                <div className="mt-0.5 text-xs text-muted md:hidden">{row.team}</div>
              </td>
              <td className="hidden py-3 pr-3 md:table-cell">{row.team}</td>
              <td className="py-3 pr-3">
                {row.reason}
                {(row.customerImpact || row.alsoFlagged.length > 0) && (
                  <div className="mono mt-1 text-xs text-muted">
                    {[row.customerImpact ? "Customer impact" : null, row.alsoFlagged.length ? `Also: ${row.alsoFlagged.join(", ")}` : null]
                      .filter(Boolean)
                      .join(" · ")}
                  </div>
                )}
              </td>
              <td className="mono py-3 text-right text-xs">{row.due ?? <span className="text-muted">None</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function WeekNumber({ count }: { count: WeekCount }) {
  if (count.value === 0) {
    return (
      <div>
        <span className="mono text-xl">0</span> {count.label}
      </div>
    );
  }
  return (
    <details>
      <summary className="cursor-pointer">
        <span className="mono text-xl">{count.value}</span> <span className="underline underline-offset-4">{count.label}</span>
      </summary>
      <ul className="mt-2 max-h-64 overflow-y-auto text-sm">
        {count.items.map((item) => (
          <li key={item.key} className="flex gap-2 border-b border-line py-1">
            <ItemName keyText={item.key} summary={item.summary} url={item.url} inline />
          </li>
        ))}
      </ul>
    </details>
  );
}

function Brief({
  view,
  data,
  now,
  note,
  text,
  choices,
}: {
  view: OpenIssuesView;
  data: BriefData;
  now: Date;
  note: RefreshNote | null;
  text: string;
  choices: TeamChoice[];
}) {
  const tz = data.config.time_zone;
  const asOf = asOfDate(now, tz);
  const notice = data.stale
    ? staleMessage(data.stale, tz)
    : note === "done" && data.mode === "demo"
      ? "This is a saved demo copy, so there is nothing new to read."
      : note
        ? REFRESH_NOTES[note]
        : null;

  return (
    <main id="main" className="mx-auto max-w-5xl px-5 py-8 md:px-8">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-fg pb-3">
        <p className="mono text-xs uppercase tracking-widest">
          {view.title} · {data.mode === "demo" ? `demo data from ${asOf}` : `week of ${asOf}`}
        </p>
        <div className="flex items-center gap-3">
          <UpdatedAt at={data.takenAt} timeZone={tz} demo={data.mode === "demo"} />
          <form method="post" action="/api/refresh">
            <button type="submit" className="button mono text-xs">
              Refresh
            </button>
          </form>
        </div>
      </header>

      {notice && (
        <p role="status" className="mono mt-4 border border-fg px-3 py-2 text-xs">
          {notice}
        </p>
      )}

      <h1 className="mt-8 text-2xl leading-tight md:text-4xl">
        <span className="highlight mono">{view.headline.count}</span> {view.headline.rest}
      </h1>
      <p className="mt-3 max-w-2xl text-muted">{view.subline}</p>
      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <CopyText text={text} />
        <TeamFilter choices={choices} team={view.team} />
      </div>

      <dl className="strip mt-8">
        {view.strip.map((n) => (
          <div key={n.label} className="strip-cell">
            <dt className="mono text-xs uppercase tracking-widest">{n.label}</dt>
            <dd className="strip-number mono">{n.value}</dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="week-heading" className="mt-8">
        <h2 id="week-heading" className="mono text-xs font-semibold uppercase tracking-widest">
          Last 7 days <span className="font-normal text-muted">· {view.week.range}</span>
        </h2>
        <div className="mt-2 grid grid-cols-2 gap-x-6 gap-y-3 border-y border-line py-3 md:grid-cols-4">
          {view.week.counts.map((c) => (
            <WeekNumber key={c.id} count={c} />
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">{view.week.note}</p>
      </section>

      <section aria-labelledby="attention-heading" className="mt-10">
        <h2 id="attention-heading" className="text-lg">
          Needs attention
        </h2>
        <p className="mt-1 text-sm text-muted">
          Up to {data.config.rules.brief.max_flags_per_team} per team, most urgent first: escalation, blocked, at risk, stuck,
          watch.
        </p>
        <div className="mt-4">
          {view.rows.length > 0 ? (
            <AttentionTable rows={view.rows} caption="Items that need attention this week, most urgent first" />
          ) : (
            <p>Nothing needs a push this week. Items show up here when a rule flags them, and each says why.</p>
          )}
        </div>

        {view.moreRows.length > 0 && (
          <details className="mt-4">
            <summary className="mono cursor-pointer text-xs uppercase tracking-widest underline underline-offset-4">
              Show all ({view.moreRows.length} more)
            </summary>
            <div className="mt-3">
              <AttentionTable rows={view.moreRows} caption="More flagged items, past the per-team limit" />
            </div>
          </details>
        )}
      </section>

      <footer className="mt-12 border-t border-fg pt-4 text-sm text-muted">
        <p>Ops Brief only reads Jira and never changes anything there.</p>
        <p className="mt-2">
          <Link href="/setup" className="underline underline-offset-4">
            Setup check
          </Link>
          {" · "}
          <a href="https://github.com/hilaestrin-afk/ops-brief" className="underline underline-offset-4" rel="noreferrer noopener">
            Source on GitHub
          </a>
          {" · "}
          <a
            href="https://github.com/hilaestrin-afk/ops-brief/blob/main/docs/business-rules.md"
            className="underline underline-offset-4"
            rel="noreferrer noopener"
          >
            How the rules work
          </a>
        </p>
      </footer>
    </main>
  );
}

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const note = isRefreshNote(params.refresh) ? params.refresh : null;

  let data: BriefData;
  try {
    data = await getBriefData();
  } catch (err) {
    if (err instanceof ConfigError) return <Notice title="The settings need fixing" lines={err.problems} setupLink />;
    if (err instanceof JiraError) return <Notice title="Can't show the brief yet" lines={[err.message]} setupLink />;
    throw err;
  }

  const now = data.mode === "demo" ? new Date(data.takenAt) : new Date();
  const result = runRules({ items: data.items, history: data.history, config: data.config, now });
  const choices = teamChoices(data.items);
  const team = chosenTeam(params.team, choices);
  const shown = filterByTeam(result, team);
  const view = buildOpenIssuesView(shown, data.items, data.config, team);
  const text = briefAsText(view, shown, data.config, asOfDate(now, data.config.time_zone));
  return <Brief view={view} data={data} now={now} note={note} text={text} choices={choices} />;
}
