/** OKRs: each objective's progress against plan, flagged only after it stays behind for weeks in a row. */
import type { Metadata } from "next";
import { Bar, ItemName, ScreenNotice, ScreenTop, StatusBadge, TH } from "@/components/ui";
import { loadScreen } from "@/data/screen-data";
import { buildOkrsView } from "@/views/screens";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "OKRs · Ops Brief" };

export default async function OkrsPage() {
  const screen = await loadScreen();
  if (!screen.ok) return <ScreenNotice title={screen.title} lines={screen.lines} />;
  const { data, result, now } = screen;
  const view = buildOkrsView(result, data.items, data.config);

  return (
    <main id="main" className="mx-auto max-w-5xl px-5 py-8 md:px-8">
      <ScreenTop screen="OKRs" data={data} now={now} headline={view.headline} subline={view.subline} />

      {view.rows.length === 0 ? (
        <p className="mt-8">There are no open objectives in Jira yet.</p>
      ) : (
        <div className="relative mt-8 overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <caption className="sr-only">Objectives, flagged ones first</caption>
            <thead>
              <tr className="border-b-2 border-fg text-left">
                <th scope="col" className={`${TH} w-32`}>
                  Flag
                </th>
                <th scope="col" className={TH}>
                  Objective
                </th>
                <th scope="col" className={`${TH} w-48`}>
                  Done vs time
                </th>
                <th scope="col" className={TH}>
                  Why
                </th>
                <th scope="col" className={`${TH} w-28 pr-0`}>
                  Owner&apos;s call
                </th>
              </tr>
            </thead>
            <tbody>
              {view.rows.map((row) => (
                <tr key={row.key} className="border-b border-line align-top">
                  <td className="py-3 pr-3">
                    <StatusBadge badge={row.badge} />
                  </td>
                  <td className="py-3 pr-3">
                    <ItemName keyText={row.key} summary={row.summary} url={row.url} />
                    <div className="mt-0.5 text-xs text-muted">{row.team}</div>
                  </td>
                  <td className="py-3 pr-3">
                    {row.bar ? (
                      <>
                        <Bar bar={row.bar} />
                        <div className="mono mt-1 text-xs text-muted">
                          {row.bar.donePct}% done · {row.bar.timePct}% time
                          {row.gap ? ` · ${row.gap}` : ""}
                        </div>
                      </>
                    ) : (
                      <span className="mono text-xs text-muted">{row.note}</span>
                    )}
                  </td>
                  <td className="py-3 pr-3">{row.reason}</td>
                  <td className="py-3 text-xs">{row.ownerCall}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="mt-8 max-w-2xl text-sm text-muted">
        {data.config.rules.okrs.measure === "points"
          ? "Done is weighed by story points: each child item counts its points, and one with no points counts as 1. "
          : "Done counts child items, each the same. "}
        The flag and the owner&apos;s call sit side by side and are never merged. The owner&apos;s call comes from a label on the objective that starts with{" "}
        <span className="mono">{data.config.fields.owner_call || "okr-"}</span>, like okr-on-track.
      </p>
    </main>
  );
}
