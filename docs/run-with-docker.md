# Run it with Docker

The image is built to run locked down: as a non-root user, on a read-only
file system, with every Linux capability dropped.

## Build and run

```bash
docker build -t ops-brief .
docker run --rm -p 3000:3000 \
  --read-only --cap-drop ALL --security-opt no-new-privileges \
  ops-brief
```

Open http://localhost:3000. With no Jira login set, it shows the Keel demo.

## On your Jira

Mount your settings file and pass the login as environment variables. Keep
the token out of your shell history, for example in a file only you can read:

```bash
docker run --rm -p 3000:3000 \
  --read-only --cap-drop ALL --security-opt no-new-privileges \
  -v "$PWD/ops-brief.config.yaml:/app/ops-brief.config.yaml:ro" \
  --env-file ./ops-brief.env \
  ops-brief
```

`ops-brief.env` holds `JIRA_SITE`, `JIRA_EMAIL` and `JIRA_API_TOKEN`, one per
line. Never commit it.

Then open `/setup` in the browser to see what it read and which fields and
labels matched.

## What's in the image

- Node.js 22 on Alpine, pinned to an exact digest. Dependabot proposes updates.
- Only the built app, the example settings file and the Keel demo data.
- No npm, npx, yarn or corepack, no source code, no tests, no `.git`.
- A health check on `/api/health`, which only answers `ok`.

## Signed images

Each release publishes a signed image with an SBOM. See
[releases](releases.md) for how to check the signature before you run it.
