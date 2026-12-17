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

A third job, "Browser tests, light and dark", opens every screen in Chromium
in both colour modes, and runs the [accessibility checks](accessibility.md).
It isn't a required check yet, so a flaky browser can't block a merge while
it settles in.

A fourth job, "Docker image runs read-only", builds the image and starts it
the way the docs say to run it: read-only file system, no Linux capabilities,
no privilege escalation. It opens every screen, and checks that the app isn't
running as root and can't write to its own folder.

## Releases and the Scorecard

Pushing a version tag runs the release workflow: a signed Docker image with
an SBOM and a build attestation ([releases](releases.md)). The OpenSSF
Scorecard workflow grades the project's security habits on every push to
`main` and weekly. Dependabot also watches the Docker base image.

## Security headers

Every response is sent with headers that stop the page being framed by
other sites, keep it on HTTPS, block the browser from guessing file types,
turn off the camera, microphone and location, and send no referrer
(`next.config.ts`).

Pages also get a strict content security policy, made fresh for every visit
(`src/proxy.ts` and `src/security/csp.ts`):

- Only scripts and styles carrying that visit's random nonce may run, so an
  injected script can't. There is no `unsafe-inline` and no `unsafe-eval`
  in production.
- Nothing loads from another site: no fonts, images, scripts or connections.
- No other site can frame the page or receive its forms.

The `/api` routes get an even tighter policy that allows nothing, and they
are never cached.

## The Refresh button can't be used to flood Jira

`POST /api/refresh` reads Jira again before the 5-minute cache runs out.
Four guards sit in front of it:

1. Only a form on Ops Brief itself may call it. A press sent from another
   site is refused.
2. Each visitor may press it 3 times a minute, and everyone together 10 times
   a minute (`src/security/rate-limit.ts`).
3. Jira itself is asked at most once every 30 seconds, however often the
   button is pressed (`src/jira/sync.ts`).
4. After a Jira failure, it waits a minute before asking again.

The answer is only a redirect back to the brief, never data or error details.
The counts live in the server's memory, so on a host that runs several copies
each copy counts on its own. Guard 3 still caps what reaches Jira.

See also [SECURITY.md](../SECURITY.md) for how to report a problem and how
the Jira token is protected.
