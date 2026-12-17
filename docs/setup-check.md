# The setup check

Before you trust the brief, check what Ops Brief can see. Run:

```
npm run setup-check
```

or open `/setup` in the running app. Both give the same report, and both only
read. In live mode the page keeps its report for 5 minutes, so reloading it
doesn't send Jira new requests each time.

## What it checks

1. **Connection.** Can it reach your site with the email and token you set?
2. **Permissions.** Can that Jira user create, edit, move, comment on, assign
   or delete items? Ops Brief never does any of these, but a view-only user
   means it couldn't even by mistake. You get a warning if it can.
3. **Items and teams.** How many items the search matched, how many teams they
   belong to, and how many have no team (those won't show under any team).
4. **Fields.** Which of the fields in your settings were found on your site,
   by name. A missing Team or Due date field fails the check; a missing Start
   date or Story points field is a warning.
5. **Sprints.** Whether sprints come from Jira or from labels, and whether
   every sprint label has dates in the settings.
6. **Labels.** For each signal (Escalation, Blocked, Cross-team, Decision
   needed, Customer impact), how many items carry its labels. A signal with no
   matches is a warning: that rule can't fire until your teams use the label,
   or you change the label in the settings to the one they already use.

The command exits with an error code when something must be fixed, so it can
run as a step before a deploy.

## On the demo

With no Jira login set, the check runs on the saved Keel snapshot:

```
✓ Demo mode: reading the saved Keel snapshot, not Jira.
✓ Demo mode never connects to Jira, so nothing can be changed.
✓ Read 99 items across 12 teams.
✓ Sprints come from labels: 7 sprint labels, all with dates.

All good.
```
