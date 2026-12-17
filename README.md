# Ops Brief

A weekly brief for R&D leaders, straight from Jira. Ops Brief reads your Jira
and puts what needs a push, a decision or an escalation this week on one page,
and every flag says why.

> **Status:** early build, Day 2 of 6. The settings file, demo data, design
> tokens, security checks and the read-only Jira reader are in. The rules
> and the brief screens come next.

> **Ops Brief has no login yet.** Anyone who can open its address can read the
> brief. Run it inside your company network or behind single sign-on unless
> your data is meant to be public. See [SECURITY.md](SECURITY.md).

<!-- Screenshot goes here once the Open issues screen exists (Day 4). -->

**Live demo:** coming with the first public link (Day 4). It shows Keel, a
made-up security company with 12 teams.

## Try it in 2 minutes

With no Jira login set, Ops Brief runs in demo mode on a saved copy of Keel's
Jira, so you need nothing but Node.js 20.9 or later.

```bash
git clone https://github.com/hilaestrin-afk/ops-brief.git
cd ops-brief
npm install
npm run dev
```

Then open http://localhost:3000.

## Use it on your Jira

1. Fork or copy this repo.
2. Copy `ops-brief.config.example.yaml` to `ops-brief.config.yaml` and set
   your Jira site and project keys. Change only what's different for you.
3. Create an API token for a **view-only** Jira user and set two environment
   variables: `JIRA_EMAIL` and `JIRA_API_TOKEN`. Never put them in a file in
   the repo.
4. Run `npm run setup-check` (or open `/setup`) to see what Ops Brief read
   and which fields and labels matched. It changes nothing in Jira.
5. Start it on your computer, with Docker, or on a host like Vercel.

## How the rules work

Ops Brief flags an item only when a rule says so, and every number is a
default you can change in the settings file. In short:

- **Escalation:** the `escalation` label, or two or more warning signs at once.
- **Blocked:** a `blocked` label or status, or an open "is blocked by" link.
- **At risk:** overdue, or due within 7 days and not started.
- **Watch / Stuck:** open longer than most of the team's finished work took.
- **Decision needed:** the `decision-needed` label.

Full details and the reasons behind each number:
[docs/business-rules.md](docs/business-rules.md) (Day 3).

## Security and privacy

Read-only, the token never leaves the server, no outside scripts or trackers,
and every change is scanned. Details in [SECURITY.md](SECURITY.md).

## How it's built

Next.js and TypeScript, with tests in Vitest. The [docs folder](docs/README.md)
explains each part in plain words.

## License

[MIT](LICENSE). Free to use, change and share, including at work.
