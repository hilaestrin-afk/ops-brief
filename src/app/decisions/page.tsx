/** Decisions: open items waiting on a decision, the longest wait first. */
import type { Metadata } from "next";
import { ItemName, ScreenNotice, ScreenTop, TH } from "@/components/ui";
import { loadScreen } from "@/data/screen-data";
import { buildDecisionsView } from "@/views/screens";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Decisions · Ops Brief" };

export default async function DecisionsPage() {
  const screen = await loadScreen();
  if (!screen.ok) return <ScreenNotice title={screen.title} lines={screen.lines} />;
  const { data, result, now } = screen;
  const view = buildDecisionsView(result, data.config);
  const labels = view.labels.join(", ");

  return (
    <main id="main" className="mx-auto max-w-5xl px-5 py-8 md:px-8">
      <ScreenTop screen="Decisions" data={data} now={now} headline={view.headline} subline={view.subline} />

      {view.rows.length === 0 ? (
        <div className="mt-8 max-w-2xl border border-fg p-4">
          <p>No open item carries a decision label right now.</p>
          <p className="mt-2 text-sm text-muted">
            To list one here, add the label <span className="mono">{labels}</span> to it in Jira. It leaves this list when the item is Done.
          </p>
        </div>
      ) : (
        <div className="relative mt-8 overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <caption className="sr-only">Items waiting on a decision, the longest wait first</caption>
            <thead>
              <tr className="border-b-2 border-fg text-left">
                <th scope="col" className={TH}>
                  Item
                </th>
                <th scope="col" className={`${TH} hidden md:table-cell`}>
                  Team
                </th>
                <th scope="col" className={TH}>
                  Status
                </th>
                <th scope="col" className={`${TH} pr-0 text-right`}>
                  Open for
                </th>
              </tr>
            </thead>
            <tbody>
              {view.rows.map((row) => (
                <tr key={row.key} className="border-b border-line align-top">
                  <td className="py-3 pr-3">
                    <ItemName keyText={row.key} summary={row.summary} url={row.url} />
                    <div className="mt-0.5 text-xs text-muted md:hidden">{row.team}</div>
                    {row.crossTeam && <div className="mono mt-1 text-xs text-muted">Also a cross-team dependency</div>}
                  </td>
                  <td className="hidden py-3 pr-3 md:table-cell">{row.team}</td>
                  <td className="py-3 pr-3">{row.status}</td>
                  <td className={`mono py-3 text-right text-xs ${row.old ? "font-semibold" : ""}`} data-old={row.old || undefined}>
                    {row.old && <span aria-hidden="true">▲ </span>}
                    {row.waiting}
                    {row.old && <span className="sr-only"> (a week or more)</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="mt-8 max-w-2xl text-sm text-muted">
        An item is listed here while it is open and carries the label <span className="mono">{labels}</span>. &ldquo;Open for&rdquo;
        counts days since the item was created in Jira, and ▲ marks one open a week or more.
      </p>
    </main>
  );
}
