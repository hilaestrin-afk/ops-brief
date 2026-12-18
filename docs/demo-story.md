# The 2-minute demo

A script for showing Ops Brief to a hiring manager or an R&D leader. Open
the [live demo](https://ops-brief-vert.vercel.app) (or `npm run dev`) and go through it in this order.

## 0:00 The problem (15 seconds)

"Every Monday someone in R&D ops spends an hour in Jira working out what
needs a push this week. Big companies buy a tool for that. Smaller ones
don't, so it's a spreadsheet or nobody does it. Ops Brief is that tool, free,
and it runs on your own Jira."

## 0:15 Open issues (40 seconds)

Point at the headline: how many items need a push, across how many teams.

"Every flag says why it's here. This one is blocked by another team's item.
This one is due Friday and hasn't started. Nothing is a black box: the rules
and every number behind them are in one settings file and written up in plain
words."

Click an item name: it opens in Jira. Click **Copy as text**: "This is the
paragraph you paste into Monday's update."

## 0:55 One question per screen (30 seconds)

- **Teams:** "Which teams are behind in this sprint. One bad sprint never
  calls a team out, only three in a row."
- **OKRs:** "Which objectives are behind, comparing work done to time passed,
  next to the owner's own call."
- **Rollouts:** "What's in each release phase, and which feature flags are
  overdue for cleanup."
- **Decisions:** "What's waiting on a decision, longest first, one click to
  the item."

## 1:25 Why it's safe to try (20 seconds)

"It only reads, with a view-only user, and the code can't send a write. The
token never reaches the browser. It's checked against the OWASP standard,
released as a signed container, tested for accessibility in light and dark
mode, and any company can point it at their own Jira with one settings file."
Open **Setup check**: "This shows exactly what it read and matched."

## 1:45 What it shows about me (15 seconds)

"I planned it like a product: a business-rules doc first, a Jira project to
track the build, six milestones, and every change through CI and review."

## If they ask

- **How does it fit our Jira?** Fields are found by name, teams come from a
  field, component, label or project, and sprints from Jira or labels.
- **Can it write to Jira?** No. See [the Jira reader](jira-reader.md).
- **What's next?** A login, a weekly email digest, and trend history.
