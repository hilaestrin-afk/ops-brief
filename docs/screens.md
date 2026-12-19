# The Teams, OKRs, Rollouts and Decisions screens

Each screen answers one question, opens with a headline that answers it, and
gives every row a plain reason. They all use the top bar, so any screen is one
click from home. The numbers come from the [business rules](business-rules.md);
these screens only lay them out.

## Teams: which teams are behind in this sprint?

One row per team, the teams that need a look first. Each row shows:

- **Health.** On track, Watch or Concern, with its mark and word, never colour
  alone.
- **Sprint progress.** A bar: the ink fill is how much of the sprint's work is
  Done, the short upright line is how much of the sprint's time has passed.
  When the fill sits left of the line, the team is behind. The numbers sit next
  to the bar so nobody has to read a length.
- **Why.** The reason in words, and how the team's last sprints ended, judged
  on the work planned at each sprint's start ("sprint-1: 7 of 10 planned
  finished (70%), 2 added later").
- **Flagged.** How many of the team's items are on the Open issues screen.

Only one bar is lime: the team furthest behind. Lime means "look here first",
so it's used once per screen.

Teams are drawn in ink, not one colour each. With 12 teams, 12 colours would
be hard to tell apart and wouldn't work for colour-blind readers, so the team
name does that job.

## OKRs: which objectives have fallen behind, and for how long?

One row per objective (an epic that has a start and due date). The bar is
the same as on Teams: work done against time passed. Work done is weighed by
story points, and an item with no estimate counts as 1 point, the same as on
Teams; the screen's footnote says how many items have no estimate. An objective is flagged
Watch or At risk only after it has been behind for **two weekly checks in a
row**, so one slow week doesn't raise an alarm. The owner's call, read from a
label such as `okr-on-track`, sits in its own column so the reader can compare
what the owner says with what the numbers say.

## Rollouts: what is in each release phase?

Five cards in rollout order: Testing, Internal release, Early adopters, GA and
GA with exceptions, each with its count and items. Below them, the count of
items behind a feature flag and of flag cleanups, then the cleanups past due:
a flag is due for removal 30 days after its feature reached GA.

## Decisions: what is waiting on someone's call?

Every open item with a decision label, longest wait first, with its team, its
status and **Open for**: the days since the item was created in Jira (Jira
doesn't say when a label was added without reading each item's history, so
the created date is the honest stand-in). One open a week or more is bold
with a ▲. Items that touch more than one team are
marked. When nothing is waiting, the screen says so and names the labels that
put an item here, so a new user knows how to use it.

## On every screen

- **Item names open Jira.** When the Jira address is set, each item's key and
  name is a link to it in Jira, opened in a new tab. In demo mode there's no
  address, so names are plain text.
- **Last updated.** The top of each screen says when the data was read from
  Jira, in the team's time zone, with the zone named (for example GMT+2). In
  demo mode it says it's saved demo data.

## Team filter

Open issues has a **Team** choice so a team lead can see only their own
items. The team sits in the address (`/?team=Keel%20Integrations`), so a
filtered view can be shared as a link. The default is all teams, and "No
team" appears when some items have none. The counts, the brief and Copy as
text all follow the filter.

## No team, explained

On the Setup check, "No team" has a small **i** beside it. Hover, tab to it or
tap it to read: no team set in Jira, or a team name that isn't in the
settings. It works with no script, so it's allowed by the security policy.

## Copy as text

The Open issues screen has a **Copy as text** button. It copies the brief as
plain text with headings and bullets, ready to paste into Slack or an email.
Every line keeps its reason and Jira key, and a link to the item when the Jira
address is set. If the browser won't allow copying, **Show as text** opens the
same text to select by hand.

## How it's checked

- Vitest checks each screen's headline, order and reasons on the saved Keel
  data, and that no page uses an inline style, which the security policy would
  block.
- Browser tests (Playwright) open every screen in Chromium, in light mode and
  in dark, and check that it loads with no errors, that the top bar marks the
  current screen and leads home, and that Copy as text works. They run on
  GitHub for every pull request and keep a screenshot of every screen in both
  modes for a week.
