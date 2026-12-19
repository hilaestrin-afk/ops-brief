# The business rules

The rules decide what the brief flags. Each one is a plain function: it takes
the items, the team history, the settings and today's date, and returns flags
with their reasons. The rules never talk to Jira and never look at the clock
themselves, so the same call gives the same answer every time, which is what
makes them easy to test.

Every number below is a default. A company changes it in
`ops-brief.config.yaml` (see [the settings file](settings.md)).

The examples use the Keel demo as it stood on Dec 17, 2026. The tests in
`tests/rules-worked-examples.test.ts` check every one of them.

## What "today" means

Every rule counts whole days in your company's time zone, set by `time_zone`
(Keel uses `Asia/Jerusalem`). At 1:30 in the morning in Tel Aviv it's already
tomorrow, even though it's still yesterday in London, and the brief should
agree with the people reading it.

Every clock time on screen names its zone, as in "Last updated Dec 19, 23:05
GMT+2", so a reader in another country doesn't read it as their own clock.

A Jira sprint comes with exact start and end moments, and a two-week sprint
usually ends at the hour it started (Wednesday 10:00 to Wednesday 10:00). Its
length is counted in 24-hour blocks, so that sprint is 14 days, from Wednesday
to the following Tuesday, and the changeover Wednesday belongs to the next
sprint only. A sprint that ends later in the day than it started (Monday 09:00
to Friday 17:00) keeps its end day. Sprint dates from the settings file are
used as they are.

## Open issues: what needs a push

| Flag | The rule | Keel on Dec 17 |
| --- | --- | --- |
| Escalation | The `escalation` label, or 2 or more of: top priority, blocked, a fixed outside date (`fixed-date` label), 3 or more items waiting on it. Blocked for 5 days or more also raises it. | KAN-66 (label, plus Highest priority and `blocks-rollout`), KAN-55 (label), KAN-37 (Highest priority and `blocked`) |
| Blocked | A `blocked` or `blocks-rollout` label, a Blocked status, or an open "is blocked by" link. The reason notes the days from 3 on, and at 5 it becomes an escalation. | KAN-66, KAN-52 and KAN-37, all since today |
| At risk | Overdue, or due within 7 days and not started | KAN-59 and KAN-60, both due Dec 23 and still To Do |
| Watch, Stuck | In progress longer than 70% (Watch) or 85% (Stuck) of what the team's finished items took. A team with fewer than 20 finished items uses "no status change for 7 days" (Watch) instead. In Review for more than 5 days is also Watch. | None: every Keel item is a day old |
| Cross-team | The `cross-team` label, or waiting on 2 or more open items owned by other teams | KAN-49, KAN-60, KAN-61 |
| Decision needed | The `decision-needed` label | KAN-61, KAN-68 |

**Customer impact** (`customer-reported`, `early-adopter-feedback`) isn't a
flag of its own. It moves a flagged item up its team's list. KAN-55, the eBPF
bug a customer reported, sorts first for Endpoint Agent.

**The brief keeps it short.** Each team shows at most 3 flagged items, ranked
escalation, blocked, at risk, stuck, watch. Within the same flag, customer
impact comes first, then the older item. The rest wait under "Show all".
Cross-team items and decisions have their own lists instead of a rank.

**On the Open issues screen** all teams share one table, so the same order is
used across teams: every escalation first, then blocked, and so on.

## Last 7 days

A strip above the table counts what moved in the 7 days up to today (today
and the 6 days before it), in the company's time zone. Each number opens its
list of items.

- **Done:** items that reached Done this week.
- **Started:** items in progress now that moved to In Progress this week.
- **New:** items created this week.
- **Overdue:** open items whose due date passed this week. Older misses are
  still flagged as At risk in the table; this number shows only what slipped
  this week.

On the Keel demo every item was created on Dec 17, so "new" shows all 99.
On a real Jira it shows the week's intake.

## Teams: sprint health

- **During the sprint:** the share of the team's sprint items that are Done,
  against the share of sprint days passed. More than 20 points behind is
  Watch. It's an early warning, not a verdict.
- **After the sprint:** of the work planned when the sprint started, the share
  finished by the sprint's last day. 80% or more is On track, 65% to 80% is
  Watch, below 65% is Concern. The plan is what was in the sprint at the end
  of its first day, read from each item's Jira history. Work carried over to
  the next sprint counts as planned and not finished in the sprint it left.
  Work added later is shown on its own ("2 added later") and never changes the
  share, so the share can't pass 100%. Work taken out before the end stays in
  the plan, as not finished.
- **Callouts:** a team is called out only when its last 3 finished sprints
  all missed, so one bad sprint doesn't put anyone on the spot.

Sprints are told apart by Jira's sprint id, so two teams' "Sprint 24" never
share dates. Counts use items. Set `rules.sprint_health.measure: points` to
use story points instead; an item with no estimate counts as 1 point, the same
rule as OKRs, and the screen says how many items have none. Why these rules:
[Rules for numbers people can trust](metric-rules.md).

Keel on Dec 17, day 8 of 14 of Sprint 1: Detection Engine has 1 of 6 items
Done (17%), about 33 points behind the time passed, so it's on Watch. DevOps
and SRE has 3 of 5 Done (60%) and is On track. Planned-against-finished starts
once Sprint 1 ends on Dec 23.

## OKRs

Each epic is an objective. The brief shows two things side by side and never
merges them:

- **The computed gap:** the share of its child items that are Done, weighed by
  story points, against the share of time passed between its start and due
  dates. An item with no estimate counts as 1 point (an estimate of 0 counts
  as 0), the same rule as Teams, and the screen says how many items have no
  estimate. A project that doesn't use points simply counts items (`rules.okrs.measure: items` does that on
  purpose; `fields.story_points` names the field if it isn't "Story Points"
  or "Story point estimate"). More than 15
  points behind is At risk, 10 to 15 is Watch. It's flagged only when it has
  been behind at each weekly check for 2 weeks in a row. When the two weeks
  disagree, the milder call wins.
- **The owner's call:** On track, At risk or Off track, read from a label such
  as `okr-off-track` when `fields.owner_call` is set to `okr-`.

Earlier weeks are worked out from the dates Jira already keeps (when each
child item was created and finished), so this needs no saved history.

Keel on Dec 17 (story points in the saved demo copy; Keel's own Jira has
none yet): KAN-6 (eBPF sensor to GA) has 11 of 37 story points Done (30%)
with 25% of the time passed, so it's On track. KAN-4 (Streaming detection
engine v3) has 0 of 32 Done with 14% of the time passed: 14 points behind,
flagged as Watch only if it's still behind on Dec 24. An epic with no start date says "Needs a
start date" instead of guessing.

## Rollouts and feature flags

- Items counted by release phase label. Keel: Testing 2, Internal release 3,
  Early adopters 4, GA 3, GA with exceptions 1.
- Flag upkeep: 31 feature-flag items and 10 stale-flag cleanups.
- A stale-flag cleanup open for more than 30 days is flagged, and so is a
  rollout that reached GA more than 30 days ago, because its flag should be
  gone by then. Nothing in Keel is 30 days old yet.

## Decisions

Open items labelled `decision-needed`, oldest first, with how many days each
has waited.

## What the rules can't see yet

These are honest limits of reading Jira without its change history. Each one
is written into the reason text so a reader isn't misled.

- **When a label was added.** Jira doesn't say, so "blocked for N days" counts
  from the item's last status change.
- **Time in In Review.** Jira's quick fields record when an item entered In
  Progress as a group, not each status inside it, so "In Review for up to N
  days" may be an overestimate.
- **Work added mid-sprint.** With sprint labels, an item added halfway counts
  as planned, so finished can't go above 100% of planned yet.
- **The owner's call from a Jira field.** For now it's read from labels only.
- **Done with no resolution date.** Some Jira setups leave the resolution date
  empty. The rules then use the date the item moved to Done.

## Where the code is

| File | What it does |
| --- | --- |
| `src/rules/index.ts` | `runRules()`: every rule in one call |
| `src/rules/open-issues.ts` | escalation, blocked, at risk, watch, stuck, cross-team, decisions |
| `src/rules/brief.ts` | the top 3 per team, in order |
| `src/rules/sprint-health.ts` | sprint health during and after each sprint |
| `src/rules/okrs.ts` | the OKR gap and the owner's call |
| `src/rules/rollouts.ts` | release phases and flag cleanup |
| `src/rules/decisions.ts` | decisions waiting |
| `src/rules/last-seven-days.ts` | the Last 7 days counts |
| `src/rules/dates.ts` | days, time zones and percentiles |

Tests: `tests/rules-worked-examples.test.ts` (the Keel examples),
`tests/rules-open-issues.test.ts` and `tests/rules-teams-okrs.test.ts` (edge
cases: no due date, no start date, an empty project, custom status names, real
Jira sprints and sprint labels, story points, time zones).
