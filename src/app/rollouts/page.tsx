/** Rollouts: items by release phase, and feature flags whose cleanup is past due. */
import type { Metadata } from "next";
import { ItemKey, ScreenNotice, ScreenTop, TH } from "@/components/ui";
import { loadScreen } from "@/data/screen-data";
import { buildRolloutsView } from "@/views/screens";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Rollouts · Ops Brief" };

export default async function RolloutsPage() {
  const screen = await loadScreen();
  if (!screen.ok) return <ScreenNotice title={screen.title} lines={screen.lines} />;
  const { data, result, now } = screen;
  const view = buildRolloutsView(result, data.items, data.config);

  return (
    <main id="main" className="mx-auto max-w-5xl px-5 py-8 md:px-8">
      <ScreenTop screen="Rollouts" data={data} now={now} headline={view.headline} subline={view.subline} />

      <section aria-labelledby="phases-heading" className="mt-8">
        <h2 id="phases-heading" className="text-lg">
          By release phase
        </h2>
        <ol className="phases mt-3">
          {view.phases.map((p, i) => (
            <li key={p.label} className="phase">
              <p className="mono text-xs uppercase tracking-widest text-muted">
                Step {i + 1} · <span className="normal-case">{p.label}</span>
              </p>
              <h3 className="mt-1 font-semibold">{p.name}</h3>
              <p className="strip-number mono phase-count">{p.count}</p>
              {p.items.length > 0 ? (
                <ul className="mt-3 text-sm">
                  {p.items.map((item) => (
                    <li key={item.key} className="border-t border-line py-2">
                      <ItemKey keyText={item.key} url={item.url} />
                      <div>{item.summary}</div>
                      <div className="text-xs text-muted">{item.team}</div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-muted">Nothing in this phase.</p>
              )}
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="flags-heading" className="mt-10">
        <h2 id="flags-heading" className="text-lg">
          Feature flags
        </h2>
        <dl className="mt-3 grid max-w-md grid-cols-2 gap-4">
          <div className="border-t border-fg pt-2">
            <dt className="mono text-xs uppercase tracking-widest text-muted">Flag items</dt>
            <dd className="mono text-2xl">{view.flagItems}</dd>
          </div>
          <div className="border-t border-fg pt-2">
            <dt className="mono text-xs uppercase tracking-widest text-muted">Cleanups</dt>
            <dd className="mono text-2xl">{view.cleanupItems}</dd>
          </div>
        </dl>

        <h3 className="mt-6 font-semibold">Cleanups past due</h3>
        {view.overdue.length === 0 ? (
          <p className="mt-2 text-sm">
            None. A flag&apos;s cleanup shows here once its rollout has been at GA for more than {view.cleanupDays} days, or a cleanup item has been open that
            long.
          </p>
        ) : (
          <div className="mt-2 overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <caption className="sr-only">Feature flag cleanups past due, the longest overdue first</caption>
              <thead>
                <tr className="border-b-2 border-fg text-left">
                  <th scope="col" className={TH}>
                    Item
                  </th>
                  <th scope="col" className={TH}>
                    Team
                  </th>
                  <th scope="col" className={TH}>
                    Why
                  </th>
                </tr>
              </thead>
              <tbody>
                {view.overdue.map((row) => (
                  <tr key={row.key} className="border-b border-line align-top">
                    <td className="py-3 pr-3">
                      <ItemKey keyText={row.key} url={row.url} />
                      <div>{row.summary}</div>
                    </td>
                    <td className="py-3 pr-3">{row.team}</td>
                    <td className="py-3 pr-3">{row.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
