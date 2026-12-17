/**
 * Live or demo?
 *
 * With both JIRA_EMAIL and JIRA_API_TOKEN set, Ops Brief reads your Jira live.
 * With neither, it runs on the saved Keel snapshot, so anyone can try it in
 * a minute and the tests never need Jira. Setting only one of the two is a
 * mistake, and the app says so rather than guessing.
 */
export type Mode = { kind: "demo" } | { kind: "live" } | { kind: "misconfigured"; problem: string };

type Env = Record<string, string | undefined>;

export function detectMode(env: Env = process.env): Mode {
  const hasEmail = Boolean(env.JIRA_EMAIL?.trim());
  const hasToken = Boolean(env.JIRA_API_TOKEN?.trim());

  if (hasEmail && hasToken) return { kind: "live" };
  if (!hasEmail && !hasToken) return { kind: "demo" };
  return {
    kind: "misconfigured",
    problem: hasEmail
      ? "JIRA_EMAIL is set but JIRA_API_TOKEN isn't. Set both to read Jira live, or neither to run the demo."
      : "JIRA_API_TOKEN is set but JIRA_EMAIL isn't. Set both to read Jira live, or neither to run the demo.",
  };
}
