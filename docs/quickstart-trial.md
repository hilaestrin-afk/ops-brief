# The quickstart, tried on a second project

Ops Brief is meant to work on any company's Jira, not just Keel's. To check
that, the "Use it on your Jira" steps in the README were followed from a fresh
clone on a second project that looks nothing like Keel.

## The second project

A small company-managed Jira project with 38 items (6 epics, 15 stories,
17 tasks) and the plain To Do, In Progress and Done statuses. Unlike Keel:

- The Team, Start date and Sprint fields exist but no item uses them.
- There is no story points field at all.
- No item carries any of Ops Brief's labels.
- Done items have no resolution date.

## How it was run

A fresh `git clone`, `npm install`, a copied settings file with the project
key changed, the three environment variables, `npm run setup-check`, then
the app. The Jira answers were the project's real items and field list,
served from a local copy of Jira's REST API, because the view-only Jira user
for the real site is created by the maintainer.

## What it found, and what changed

| Rough spot | Fix |
| --- | --- |
| No item had a team, and the only hint was "38 items have no team". The Teams screen was empty with no way forward. | New `teams.source: project`, one team per project, for companies where each team has its own project. When no item has a team, the setup check now says so and names the options. |
| "Couldn't find a field named "Story Points or Story point estimate"" read like an error, though points are optional with the default settings. | The line now says the field is optional and Ops Brief works without it. |
| Five separate warnings about unused labels buried the useful lines. | One line now lists them all. |
| Leaving the example address in the settings file led to a confusing connection error. | It now stops at once: "jira.site is still the example address". |
| "Read 38 items across 1 teams" and "All 1 team are on track" on a screen with no sprint. | Fixed the wording, and the Teams headline now says no team has a sprint yet. |

Every screen loaded on the second project. Done items without a resolution
date were already handled (the status change date is used instead).

## How long it takes

The clone, install and setup check run in about a minute on a normal
connection. Most of the 15 minutes goes to the parts done in Jira: creating
the view-only user and its API token, and choosing the project keys. The
tests in `tests/setup-check.test.ts` now include a project shaped like this
one, so it stays working.
