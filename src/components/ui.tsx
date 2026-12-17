/**
 * Small pieces the screens share. All server-rendered, no browser code, and
 * no inline styles (the security policy blocks them), so bar lengths are SVG
 * attributes and colours come from the stylesheet.
 */
import Link from "next/link";
import type { BriefData } from "@/data/source";
import type { Badge, ProgressBar } from "@/views/screens";
import type { TeamChoice } from "@/views/team-filter";
import { asOfDate } from "@/views/screens";

/**
 * An item's key and name. When the Jira address is set, the whole thing is one
 * link that opens the item in Jira in a new tab, so a reader can act on it
 * straight from the brief. With no address (as in the demo) it's plain text.
 */
export function ItemName({ keyText, summary, url, inline = false }: { keyText: string; summary: string; url: string | null; inline?: boolean }) {
  const name = inline ? <span>{summary}</span> : <span className="mt-0.5 block">{summary}</span>;
  const body = (
    <>
      <span className="mono text-xs">{keyText}</span>
      {inline ? " " : null}
      {name}
    </>
  );
  if (!url) return inline ? <span>{body}</span> : <div>{body}</div>;
  return (
    <a href={url} className={`item-link ${inline ? "" : "block"}`} rel="noreferrer noopener" target="_blank">
      {body}
      <span className="sr-only"> (opens Jira in a new tab)</span>
    </a>
  );
}

export function StatusBadge({ badge }: { badge: Badge }) {
  return (
    <span className="flag mono" data-tone={badge.tone}>
      <span aria-hidden="true">{badge.mark}</span> {badge.word}
    </span>
  );
}

/** Work done as a bar, with a tick where the time passed is. Numbers are given in text next to it. */
export function Bar({ bar }: { bar: ProgressBar }) {
  return (
    <svg className="bar" data-notice={bar.notice ? "true" : undefined} viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <rect className="bar-track" x="0" y="0" width="100" height="10" />
      <rect className="bar-fill" x="0" y="0" width={bar.donePct} height="10" />
      <line className="bar-time" x1={bar.timePct} x2={bar.timePct} y1="-3" y2="13" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function ScreenNotice({ title, lines }: { title: string; lines: string[] }) {
  return (
    <main id="main" className="mx-auto max-w-3xl p-8">
      <h1 className="text-xl">{title}</h1>
      <ul className="mt-4 list-disc pl-6">
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <p className="mt-4">
        <Link href="/setup" className="underline underline-offset-4">
          Open the setup check
        </Link>{" "}
        to see what Ops Brief could read.
      </p>
    </main>
  );
}

/** The date line, headline and one-line summary at the top of a screen. */
export function ScreenTop({
  screen,
  data,
  now,
  headline,
  subline,
}: {
  screen: string;
  data: BriefData;
  now: Date;
  headline: string;
  subline: string;
}) {
  const tz = data.config.time_zone;
  const asOf = asOfDate(now, tz);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-fg pb-3">
        <p className="mono text-xs uppercase tracking-widest">
          {screen} · {data.mode === "demo" ? `demo data from ${asOf}` : `week of ${asOf}`}
        </p>
        <UpdatedAt at={data.takenAt} timeZone={tz} demo={data.mode === "demo"} />
      </div>
      <h1 className="mt-8 text-2xl leading-tight md:text-4xl">{headline}</h1>
      <p className="mt-3 max-w-2xl text-muted">{subline}</p>
    </>
  );
}

export const TH = "mono py-2 pr-3 text-xs font-semibold uppercase tracking-widest";

/**
 * A small "i" that explains a label. Hover or focus shows the text, and a tap
 * or Enter keeps it open, so it works with a mouse, a keyboard and a phone.
 * Built on <details>, so it needs no script.
 */
export function InfoTip({ label, text }: { label: string; text: string }) {
  return (
    // The text sits next to the toggle, not inside it, so screen readers read
    // it as a note. Hover or focus shows it; a tap or Enter keeps it open.
    <span className="info-tip">
      <details>
        <summary aria-label={`What ${label} means`} className="info-icon mono">
          i
        </summary>
      </details>
      <span role="note" className="info-text normal-case tracking-normal">
        {text}
      </span>
    </span>
  );
}

/** "Last updated" plus the date and time the data was read, in the brief's time zone. */
export function updatedText(at: string, timeZone: string): string {
  return new Date(at).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone,
  });
}

/**
 * The small "Last updated" line at the top of every screen, so a reader can
 * trust how fresh the numbers are. In demo mode it says the data is a saved copy.
 */
export function UpdatedAt({ at, timeZone, demo }: { at: string; timeZone: string; demo: boolean }) {
  return (
    <p className="mono text-xs text-muted">
      Last updated <time dateTime={at}>{updatedText(at, timeZone)}</time>
      {demo ? " · saved demo data" : null}
    </p>
  );
}

/**
 * Pick a team on Open issues. A plain form that puts the team in the address
 * (?team=...), so it needs no script and a filtered view can be shared.
 */
export function TeamFilter({ choices, team }: { choices: TeamChoice[]; team: string | null }) {
  return (
    // Keyed by team so the choice resets when "Show all teams" moves on without a reload.
    <form key={team ?? "all"} method="get" action="/" className="flex flex-wrap items-center gap-2" aria-label="Filter by team">
      <label htmlFor="team" className="mono text-xs uppercase tracking-widest text-muted">
        Team
      </label>
      <select id="team" name="team" defaultValue={team ?? ""} className="select mono text-xs">
        <option value="">All teams</option>
        {choices.map((c) => (
          <option key={c.value} value={c.value}>
            {c.label}
          </option>
        ))}
      </select>
      <button type="submit" className="button mono text-xs">
        Show
      </button>
      {team !== null && (
        <Link href="/" className="mono text-xs underline underline-offset-4">
          Show all teams
        </Link>
      )}
    </form>
  );
}
