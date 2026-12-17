# Security at a glance

Ops Brief reads a company's Jira, so it's built as if it holds sensitive data,
even though it only ever reads. This page is the one-minute version. The full
requirement-by-requirement check is in [ASVS Level 2](asvs-level-2.md), and
what to set when you run it is in the
[hardening checklist](../README.md#hardening-checklist).

## Where the data goes

```mermaid
flowchart LR
  V[Visitor's browser] -- "HTTPS: pages only (HTML, no raw Jira data)" --> A
  subgraph Host["Your host (Vercel, Docker, your own server)"]
    A[Ops Brief server<br/>read-only file system, non-root]
    S[(Settings file<br/>no secrets)]
    E[(JIRA_EMAIL, JIRA_API_TOKEN<br/>environment or secret store)]
    C[(5-minute cache<br/>in memory only)]
    S --> A
    E --> A
    A <--> C
  end
  A -- "HTTPS, read-only: GET plus one read-only POST,<br/>only /rest/api/3/, redirects refused" --> J[Jira Cloud<br/>your site only]
```

Nothing else is on the map, on purpose: no database, no analytics, no
fonts or scripts from other sites, no AI service, no email.

## What it holds, and how each is protected

| Data | How sensitive | How it's protected |
| --- | --- | --- |
| Jira API token and email | Secret | Only in environment variables or the host's secret store. Read only by the server. Never sent to the browser, never in logs or error messages (tested). The settings file refuses any key that looks like a secret. |
| Jira item data (keys, titles, status, dates, labels, team) | Company-internal | Fetched over HTTPS by a view-only user. Only the fields the rules use: no descriptions, comments, attachments or people. Kept in memory for 5 minutes, never written to disk. Pages are sent with no-store. |
| Settings file | Not secret | Safe to commit. Your Jira address can stay out of it in `JIRA_SITE`. |
| The visitor | Nothing kept | No cookies, no browser storage, no trackers. |

## Main protections

- **Read-only by design.** The Jira client has no way to send PUT, PATCH or
  DELETE, allows exactly one read-only POST (bulk fetch), and only calls
  `/rest/api/3/` on your site. Tests fail if anything else is tried. The setup
  check warns if the Jira user could change items.
- **Strict browser rules.** A fresh content security policy on every page,
  with no inline or eval'd scripts, no framing, no referrer, HSTS and nosniff.
- **Hard to abuse.** The Refresh button only works from Ops Brief itself, is
  rate-limited per visitor and overall, and Jira is asked at most once every
  30 seconds.
- **Locked-down container.** The Docker image runs as a non-root user on a
  read-only file system with no shell tools for npm, pinned to an exact base
  image. CI starts it that way and opens every screen.
- **Supply chain.** Every GitHub Action is pinned to a commit. Releases are
  signed with Sigstore, ship an SBOM and a build attestation. CodeQL, npm audit,
  Dependabot and the OpenSSF Scorecard watch the project.

## Cryptography in use

| What | Where | Who provides it |
| --- | --- | --- |
| TLS to Jira | `src/jira/http.ts` | Node.js, certificate checks always on |
| CSP nonce, 128 bits | `src/security/csp.ts` | `crypto.getRandomValues` |
| Image signature | `.github/workflows/release.yml` | Sigstore cosign, keyless, GitHub OIDC |
| HTTPS to visitors | your host | Vercel or your proxy |

Ops Brief stores no passwords and encrypts nothing itself.

## Known gaps

1. **No login yet.** Anyone who can open the address can read the brief. Run
   it inside your network or behind single sign-on. A login is planned.
2. **No security logs yet.** Use your host's request logs for now.

Report a problem privately: [SECURITY.md](../SECURITY.md).
