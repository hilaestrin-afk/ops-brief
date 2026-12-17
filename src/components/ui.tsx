/**
 * Small pieces the screens share. All server-rendered, no browser code, and
 * no inline styles (the security policy blocks them), so bar lengths are SVG
 * attributes and colours come from the stylesheet.
 */
import Link from "next/link";
import type { BriefData } from "@/data/source";
import type { Badge, ProgressBar } from "@/views/screens";
import { asOfDate } from "@/views/screens";

export function ItemKey({ keyText, url }: { keyText: string; url: string | null }) {
  if (!url) return <span className="mono text-xs">{keyText}</span>;
  return (
    <a href={url} className="mono text-xs underline underline-offset-4" rel="noreferrer noopener" target="_blank">
      {keyText}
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
  const synced = new Date(data.takenAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: tz });
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-fg pb-3">
        <p className="mono text-xs uppercase tracking-widest">
          {screen} · {data.mode === "demo" ? `demo data from ${asOf}` : `week of ${asOf}`}
        </p>
        <p className="mono text-xs text-muted">
          {data.mode === "demo" ? "Saved copy from" : "Last synced"} <time dateTime={data.takenAt}>{synced}</time>
        </p>
      </div>
      <h1 className="mt-8 text-2xl leading-tight md:text-4xl">{headline}</h1>
      <p className="mt-3 max-w-2xl text-muted">{subline}</p>
    </>
  );
}

export const TH = "mono py-2 pr-3 text-xs font-semibold uppercase tracking-widest";
