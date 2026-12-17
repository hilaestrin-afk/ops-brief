# Security policy

Ops Brief reads a company's Jira, so we treat it as software that holds
sensitive data, even though it only ever reads.

## Reporting a vulnerability

Please report security problems privately, not in a public issue:

1. Open the repository's **Security** tab.
2. Choose **Report a vulnerability** and describe what you found and how to reproduce it.

You'll get a first reply within 7 days. Once a fix is ready, we publish a
security advisory and credit you if you'd like.

## Supported versions

Only the latest release on `main` gets security fixes.

## How Ops Brief protects your data

- **Read-only.** The Jira reader is built to send only read requests and to
  refuse any other kind. Use a view-only Jira user with a read-only token.
- **The token stays on the server.** The Jira email and token live only in
  environment variables (`JIRA_EMAIL`, `JIRA_API_TOKEN`) or your host's secret
  store. They are never in the code, the settings file, the browser, logs or
  error messages. The settings file refuses any key that looks like a secret.
- **Only what it needs.** It fetches only the fields it uses: no descriptions,
  comments or attachments.
- **No third parties.** Fonts ship with the app. There are no analytics,
  trackers or outside scripts, and a strict Content Security Policy blocks them.
- **Checked on every change.** CI runs the tests, CodeQL code scanning and
  `npm audit`. Dependabot proposes updates to libraries and GitHub Actions.
- **Built to a standard.** The design follows OWASP ASVS Level 2.

## Important: Ops Brief has no login yet

Anyone who can open your Ops Brief address can read the brief. Run it inside
your company network or behind your company's single sign-on, unless your
data is meant to be public (like the Keel demo).
