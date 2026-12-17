# How the parts fit together

Ops Brief has three parts, and each has one job.

1. **Jira reader** (Day 2). Asks Jira for the items in your projects and keeps
   only the few fields Ops Brief uses. It runs only on the server and only reads.
2. **Rules** (Day 3). Plain functions: they take the items and today's date and
   return flags, each with its reason. They never talk to Jira, which is why
   they're easy to test.
3. **Screens** (Days 4 and 5). Show the flags: Open issues, Teams, OKRs,
   Rollouts and Decisions.

Everything in between uses one small record per Jira item, called a
`WorkItem` (see `src/domain/types.ts`). The reader produces it, the rules read
it, the screens show it. The demo snapshot is a saved list of the same records,
so the rules and screens can't tell demo from live.

## Live or demo

`src/data/mode.ts` decides:

| JIRA_EMAIL and JIRA_API_TOKEN | Result |
| --- | --- |
| both set | reads Jira live |
| neither set | demo mode on the saved Keel snapshot |
| only one set | stops and says which one is missing |

## What's in the repo today (Day 4)

| Folder or file | What it is |
| --- | --- |
| `src/config/` | the settings file's shape and its error messages |
| `src/demo/` | the Keel snapshot and the Keel settings |
| `src/domain/types.ts` | the `WorkItem` record |
| `src/jira/` | the Jira reader: requests, field lookup, paging, cache ([how it works](jira-reader.md)) |
| `src/rules/` | the business rules: items and today's date in, flags with reasons out ([how they work](business-rules.md)) |
| `src/data/source.ts` | hands the screens demo or live items, so they never need to know which |
| `src/views/` | turns the rules' results into what a screen shows: rows, counts, links to Jira |
| `src/app/page.tsx` | the Open issues screen, the first page anyone sees ([how it reads](open-issues-screen.md)) |
| `src/app/api/refresh/` | the Refresh button, rate limited |
| `src/security/` and `src/proxy.ts` | the content security policy and the rate limiter ([details](ci-and-security.md)) |
| `examples/` | ready-made settings files, such as Keel's for the live demo |
| `src/setup/` and `/setup` | the setup check ([how it works](setup-check.md)) |
| `src/app/` | the app's pages and the design tokens (`globals.css`) |
| `tests/` | checks that run on every change |
| `.github/` | the automatic checks (CI, CodeQL, Dependabot) |
