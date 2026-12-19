# Ops Brief

[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/hilaestrin-afk/ops-brief/badge)](https://scorecard.dev/viewer/?uri=github.com/hilaestrin-afk/ops-brief)

A weekly brief for R&D leaders, straight from Jira. Ops Brief reads your Jira
and puts what needs a push, a decision or an escalation this week on one page,
and every flag says why.

> **Status:** first version, built in 6 days. Five screens (Open issues,
> Teams, OKRs, Rollouts and Decisions), tested in light and dark mode and for
> accessibility, a locked-down Docker image and signed releases. Tried on a
> second Jira project besides Keel.

> **Ops Brief has no login yet.** Anyone who can open its address can read the
> brief. Run it inside your company network or behind single sign-on unless
> your data is meant to be public. See [SECURITY.md](SECURITY.md).

<!-- Screenshot goes here once the live demo is up. -->

**Live demo:** https://ops-brief-vert.vercel.app shows Keel, a made-up
security company with 12 teams, read live from Jira. Links to Jira items open
Jira's sign-in page, because the Keel Jira project is private. Keel's items
were all made during its first sprint, so the demo judges a finished sprint on
the work it lists now; a real team's plan comes from each item's Jira history
([why](docs/metric-rules.md#3-say-when-a-number-is-an-estimate)).

What you'll see: how many items need a push this week and across how many
teams, a strip of escalations, blocked, at risk and decisions, what moved in
the last 7 days, and a table of every flagged item with the reason it's there
and a link to it in Jira. [How the screen reads](docs/open-issues-screen.md).

Four more screens answer one question each: which teams are behind in this
sprint, which objectives have fallen behind, what is in each release phase, and
what is waiting on a decision. [How they read](docs/screens.md).

## Try it in 2 minutes

With no Jira login set, Ops Brief runs in demo mode on a saved copy of Keel's
Jira, so you need nothing but Node.js 20.9 or later.

```bash
git clone https://github.com/hilaestrin-afk/ops-brief.git
cd ops-brief
npm install
npm run dev
```

Then open http://localhost:3000. You'll see the Open issues screen on
Keel's saved data.

## Use it on your Jira

About 15 minutes, most of it in Jira. [How this was tested](docs/quickstart-trial.md).

1. Fork or copy this repo, then `npm install`.
2. Copy `ops-brief.config.example.yaml` to `ops-brief.config.yaml` and set
   your project keys. Change only what's different for you. Put your Jira
   address in the file, or in a `JIRA_SITE` environment variable to keep it
   out of a public repo.
3. Say where your teams are kept, in `teams.source`: the Team field (the
   default), a component, a label like `team-payments`, or `project` when
   each team has its own Jira project.
4. Create an API token for a **view-only** Jira user and set two environment
   variables: `JIRA_EMAIL` and `JIRA_API_TOKEN`. Never put them in a file in
   the repo.
5. Run `npm run setup-check` (or open `/setup`) to see what Ops Brief read
   and which fields and labels matched. It changes nothing in Jira. Warnings
   about labels nobody uses yet are fine: those rules start working once your
   teams add the labels.
6. Start it: `npm run build && npm start`, with
   [Docker](docs/run-with-docker.md), or on a host like Vercel. Then work
   through the [hardening checklist](#hardening-checklist).

## How the rules work

Ops Brief flags an item only when a rule says so, and every number is a
default you can change in the settings file. In short:

- **Escalation:** the `escalation` label, or two or more warning signs at once.
- **Blocked:** a `blocked` label or status, or an open "is blocked by" link.
- **At risk:** overdue, or due within 7 days and not started.
- **Watch / Stuck:** open longer than most of the team's finished work took.
- **Decision needed:** the `decision-needed` label.

Full details and the reasons behind each number:
[docs/business-rules.md](docs/business-rules.md). The rules every metric
follows, such as judging a sprint on the work planned at its start and telling
sprints apart by Jira's id: [docs/metric-rules.md](docs/metric-rules.md).

## Run the Keel demo live

To show Keel read live, as the public demo does, set these on the host:

| Variable | Value |
| --- | --- |
| `OPS_BRIEF_CONFIG` | `examples/keel.config.yaml` |
| `JIRA_SITE` | the Jira address that holds the Keel project |
| `JIRA_EMAIL` | the view-only Jira user's email |
| `JIRA_API_TOKEN` | that user's API token |

## Security and privacy

Read-only, the token never leaves the server, no outside scripts or trackers,
a fresh content security policy on every page, a rate-limited Refresh button,
a locked-down container, signed releases, and every change is scanned.

- [Security at a glance](docs/security-overview.md): one page, with a
  diagram of where the data goes.
- [OWASP ASVS Level 2](docs/asvs-level-2.md): every requirement, with where
  the code meets it.
- [SECURITY.md](SECURITY.md): how to report a problem.

### Hardening checklist

When you run it for your company:

- [ ] **Keep it private.** Ops Brief has no login yet. Run it inside your
      network, or behind your company's single sign-on (for example
      Cloudflare Access, Google IAP or an SSO proxy).
- [ ] **View-only Jira user.** Create a separate user that can only browse
      the projects you list. The setup check warns if it can change items.
- [ ] **Token in a secret store.** Set `JIRA_EMAIL` and `JIRA_API_TOKEN` in
      your host's secrets, never in a file or the repo. Rotate the token at
      least yearly and when someone with access leaves.
- [ ] **HTTPS only,** with a publicly trusted certificate, on its own
      hostname.
- [ ] **Run the container locked down:** `--read-only --cap-drop ALL
      --security-opt no-new-privileges`, as in
      [run with Docker](docs/run-with-docker.md).
- [ ] **Check the image** signature before you run a release
      ([how](docs/releases.md)).
- [ ] **Limit where the server can connect:** only your Jira site, if your
      network allows outbound rules.
- [ ] **Keep it updated:** take new releases, or merge Dependabot updates in
      your fork.
- [ ] **Keep the host's request logs,** since Ops Brief doesn't write security
      logs yet.

## How it's built

Next.js and TypeScript, with tests in Vitest and browser tests in Playwright. The [docs folder](docs/README.md)
explains each part in plain words. Showing it to someone? Here's a
[2-minute walk-through](docs/demo-story.md).

## Accessibility

Every screen is checked for WCAG 2.1 AA in light and dark mode: automatic
rules, text contrast, keyboard use and phone-width layout.
[What's tested](docs/accessibility.md).

## License

[MIT](LICENSE). Free to use, change and share, including at work.
