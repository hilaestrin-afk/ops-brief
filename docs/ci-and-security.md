# Checks on every change

Every push and pull request runs these on GitHub, automatically:

| Check | What it catches |
| --- | --- |
| Lint | common mistakes and risky patterns in the code |
| Type check | values used as the wrong kind of thing |
| Tests | the settings rules, demo mode, the snapshot and the Jira reader still behave, and nothing can write to Jira |
| Build | the app still builds for production |
| npm audit | a library with a known high or critical vulnerability |
| CodeQL | security bugs in the code itself (also weekly) |

Dependabot also opens a pull request each week when a library or a GitHub
Action has a newer or safer version. It skips two kinds of update on purpose:
TypeScript 7 (Next.js's lint rules don't support it yet) and Node type
definitions newer than the Node version the app runs on (22).

Each GitHub Action is pinned to an exact commit, with its version in a
comment, so a tag that someone moves can't change what runs.

## Rules on the main branch

Changes reach `main` only through a pull request, and only after the
"Lint, types, tests, build" and CodeQL checks pass. Nobody can delete `main`
or rewrite its history. GitHub's secret scanning blocks a push that contains
a token.

The workflows only have read access to the code, and they have no Jira login:
tests run on the demo snapshot.

## Security headers

Every page is sent with headers that stop it being framed by other sites,
block outside scripts, fonts and connections, and send no referrer. The full
policy is tightened when the public link goes up (Day 4).

See also [SECURITY.md](../SECURITY.md) for how to report a problem and how
the Jira token is protected.
