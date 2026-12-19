# The Open issues screen

The first page anyone sees. It answers one question: what needs a push this
week, and why?

## How it reads, top to bottom

1. **The headline.** How many items need a push, across how many teams. The
   count sits on a lime highlight so it's the first thing the eye lands on.
2. **The number strip.** Escalations, blocked, at risk, stuck or watch, and
   decisions waiting, on a dark band.
3. **Last 7 days.** Done, started & still active, new and overdue. Each number
   opens its list. "Started & still active" counts work moved to In Progress
   this week that is still in progress; work started and finished in the same
   week counts once, as done, and a note under the strip says so.
   How they're counted: [business rules](business-rules.md#last-7-days).
4. **Needs attention.** One row per flagged item: its status, the item, the
   team, the reason it's here and its due date. Most urgent first. Other flags
   on the same item show under the reason ("Also: Blocked"), and customer
   impact is marked. Up to 3 per team; the rest sit under "Show all".
5. **Copy as text.** Under the headline, a button copies the whole brief as
   plain text for Slack or email. [More](screens.md#copy-as-text).
6. **The footer.** A reminder that Ops Brief only reads Jira, and links to the
   setup check, the code and the rules.

Every item key links to the item in Jira, in a new tab, once the settings
have a Jira address. In demo mode there's no address, so keys are plain text.

## Fresh data

The header says when the data was read: "Last synced" in live mode, "Saved
copy from" in demo mode. Refresh reads Jira again now instead of waiting for
the 5-minute cache, within the limits in
[checks on every change](ci-and-security.md#the-refresh-button-cant-be-used-to-flood-jira).
If Jira doesn't answer, the page keeps the last good copy and says so.

## Accessibility

A first pass, on Dec 17, 2026:

- Every text colour pair meets WCAG AA (4.5 to 1). The lowest is the blocked
  badge in light mode at 4.6. In dark mode the blocked badge uses dark text,
  because light text on its lighter rust was only 2.6.
- Status is never colour alone: each badge has a mark and a word.
- A "Skip to the brief" link comes first for keyboard users. Every control is
  a real link, button or disclosure, and has a visible focus ring.
- The table has a caption and column headers. Links that open Jira say so to
  screen readers.
- The page follows the system's light or dark setting.

The browser tests and the [accessibility checks](accessibility.md) run on
every change. A hands-on run-through with a screen reader is still to do.

## Where the code is

| File | What it does |
| --- | --- |
| `src/app/page.tsx` | the page |
| `src/views/open-issues.ts` | rows, counts and links, from the rules' results |
| `src/rules/last-seven-days.ts` | the Last 7 days counts |
| `src/app/api/refresh/route.ts` | the Refresh button |
| `src/app/globals.css` | the strip, badges and highlight |

Tests: `tests/open-issues-view.test.ts`, `tests/last-seven-days.test.ts`,
`tests/refresh-route.test.ts`, `tests/security-headers.test.ts`.
