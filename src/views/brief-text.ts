/**
 * The weekly brief as plain text, for "Copy as text". Headings and bullets
 * that paste cleanly into Slack, Confluence or an email. Every line keeps its
 * Jira key and its reason, and its Jira link when the address is known.
 */
import type { RulesResult } from "../rules";
import type { OpenIssuesView } from "./open-issues";
import { buildDecisionsView } from "./screens";
import type { OpsBriefConfig } from "../config/schema";

export function briefAsText(view: OpenIssuesView, result: RulesResult, config: OpsBriefConfig, asOf: string): string {
  const lines: string[] = [];
  lines.push(view.team !== null ? `${view.title} · ${view.team} · ${asOf}` : `${view.title} · ${asOf}`);
  lines.push(`${view.headline.count} ${view.headline.rest}. ${view.subline}`);
  lines.push("");

  lines.push("Needs attention");
  const rows = [...view.rows, ...view.moreRows];
  if (rows.length === 0) lines.push("- Nothing is flagged this week.");
  for (const r of rows) {
    const due = r.due ? ` Due ${r.due}.` : "";
    const link = r.url ? ` ${r.url}` : "";
    lines.push(`- ${r.word}: ${r.key} ${r.summary} (${r.team}). ${r.reason}${due}${link}`);
  }
  lines.push("");

  const counts = view.week.counts.map((c) => `${c.value} ${c.label}`).join(", ");
  lines.push(`Last 7 days (${view.week.range})`);
  lines.push(`- ${counts}`);
  lines.push("");

  const decisions = buildDecisionsView(result, config);
  lines.push("Decisions waiting");
  if (decisions.rows.length === 0) lines.push("- None.");
  for (const d of decisions.rows) {
    const link = d.url ? ` ${d.url}` : "";
    lines.push(`- ${d.key} ${d.summary} (${d.team}). ${d.waiting}.${link}`);
  }

  return lines.join("\n");
}
