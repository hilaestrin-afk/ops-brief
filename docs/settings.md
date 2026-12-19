# The settings file

Everything that differs between companies lives in one file,
`ops-brief.config.yaml`. Nothing about Keel, or any company, is in the code.

## How to start

Copy `ops-brief.config.example.yaml` to `ops-brief.config.yaml`. Every setting
has a default, so you only keep the lines you change. An empty file works.

## What's in it

| Section | What it controls |
| --- | --- |
| `time_zone` | what "today" means for every rule, e.g. `Asia/Jerusalem` (default `UTC`) |
| `jira` | your site address, project keys, an optional extra filter, and how far back finished work counts |
| `teams` | where an item's team comes from: a field, a component, a label like `team-payments`, or the project (`source: project`, one team per project key, for a company where each team has its own project) |
| `sprints` | real Jira sprints, or sprint labels with dates; `scope_at_start` says where a sprint's plan comes from (`history`, the default, or `listed` for imported or made-up data) |
| `fields` | the names of your start date, due date and "owner's call" fields |
| `signals` | which labels and statuses mean escalation, blocked, cross-team, decision needed and customer impact |
| `rules` | the numbers behind each flag (days, percentages, how many flags per team) |
| `digest`, `ai`, `history`, `login` | empty for now, kept for later features so your file keeps working |

## What happens when it's wrong

The file is checked against a fixed shape when the app starts. If something
doesn't fit, the app stops and lists each problem in a sentence, for example:

- `rules: "stuk" is not a setting Ops Brief knows. Check the spelling…`
- `rules.stuck.fallback_days: expected number, got text.`
- `sprints.dates[1].start: must be a date written as YYYY-MM-DD.`

A misspelt setting is an error, not silently ignored, because a silently
ignored setting means a rule quietly uses the default and nobody notices.

## The Jira address from the host

`jira.site` can also come from an environment variable, `JIRA_SITE`. When
it's set, it wins over the file. That lets a public fork keep its company's
Jira address out of the repo: the file names the projects and rules, and the
host (Vercel, Docker) holds the address next to the login.

The address is checked the same way either way: it has to start with
`https://`.

To point the app at a settings file with another name, set
`OPS_BRIEF_CONFIG`. The Keel demo, for example, runs live with
`OPS_BRIEF_CONFIG=examples/keel.config.yaml`.

## Secrets never go here

If any key looks like a secret (`token`, `password`, `api_key` and so on),
the app refuses the file and says to use environment variables instead. That
keeps the file safe to commit and share.

The code: `src/config/schema.ts` (the shape and defaults),
`src/config/load.ts` (reading and checking), `src/config/errors.ts` (the
messages). Tests: `tests/config.test.ts`.
