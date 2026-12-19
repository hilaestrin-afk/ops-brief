# Rules for numbers people can trust

Ops Brief exists to tell an R&D leader where to look. A wrong number sends
them to the wrong team, so every metric follows these rules. They came out of
a code review in December 2026; each one names the mistake it prevents and
where the code keeps to it. Use them for any new screen or rule.

## 1. Tell things apart by their id, never by their name

Names repeat. Two teams can each run a "Sprint 24" with different dates, and
a match on the name mixes their dates up.

- Key everything on the id Jira gives it: sprint id, issue key, field id.
- Keep the name for display only.
- Where: `src/rules/sprint-health.ts` keys sprints on Jira's sprint id (or on
  the sprint label, which is unique per project). The setup check counts
  sprints by id too.

## 2. A commitment is what was planned at the start

"How much of the plan did the team finish?" only means something if the plan
is fixed when the sprint starts.

- Read the plan from history: what was in the sprint at the end of its first
  day. Jira's change history says when each item joined or left a sprint.
- Work carried over to the next sprint stays in the sprint it was planned in,
  as not finished. Keeping only an item's current sprint makes carried-over
  work vanish, and a team that finished 7 of 10 shows 100%.
- Work added later is counted on its own, so it can't hide a miss or make a
  share go past 100%.
- Work taken out before the end stays in the plan, as not finished.
- Where: `src/rules/sprint-membership.ts` and `src/rules/sprint-health.ts`.
  The Jira reader keeps every sprint an item lists, and its sprint moves from
  the change history (`src/jira/normalize.ts`).

## 3. Say when a number is an estimate

When history is missing, a number can still be useful, but the reader has to
know what it rests on.

- Mark results that rest on a guess, and say so on the screen in words.
- Where: a finished sprint with items that have no Jira history is marked
  `estimated`, and the Teams screen says that the plan was taken from the
  items the sprint lists now. Made-up data, like the Keel demo, can say
  `sprints.scope_at_start: listed` in its settings, and then the Teams screen
  and the README say in plain words that the demo's sprint plan is the work
  each sprint lists now.

## 4. One rule for missing data, used everywhere

If two screens treat the same gap differently, the same team looks fine on one
and behind on the other.

- An item with no estimate counts as 1 point, on every screen that counts
  points. An estimate of 0 counts as 0.
- Show how much of a number rests on that rule ("3 of 20 sprint items have no
  estimate, and each counts as 1 point").
- Where: `src/rules/estimates.ts`, used by Teams and OKRs.

## 5. A threshold must be reachable

A limit the numbers can never pass is dead code that looks like a rule.

- Before adding a threshold, check the formula can reach it.
- Where: the old "above 115% is Watch" limit on finished sprints is gone,
  because finished work is counted out of the same plan and can't pass 100%.

## 6. A label says exactly what it counts

A number someone can read two ways will be read the wrong way in a meeting.

- Name the number by what it counts, and add a one-line note when the rule
  isn't obvious.
- Where: the Last 7 days strip says "started & still active", with a note that
  work started and finished in the same week counts once, as done.

## 7. Every rule has a test that shows the mistake it prevents

- Where: `tests/sprint-commitment.test.ts` has a test for each rule above, with
  the worked example from the review (10 planned, 7 finished, 3 carried over
  must show 70%, not 100%).
