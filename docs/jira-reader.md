# The Jira reader

The reader is the only part of Ops Brief that talks to Jira. It lives in
`src/jira/` and runs only on the server, so the Jira token never reaches a
visitor's browser.

## It only reads

Every request goes through one file, `src/jira/http.ts`.

- It can send GET requests, which only read.
- It can send one POST, to Jira's bulk fetch (`/rest/api/3/issue/bulkfetch`).
  That request also only reads; Jira just needs the list of items in a body.
  Any other POST is refused before it leaves the server.
- It has no way to send PUT, PATCH or DELETE.
- It only calls addresses under `/rest/api/3/` on the site in your settings,
  and only over https.

`tests/jira-readonly.test.ts` checks all of this on every change. It fails if
any file adds a write method, if anything other than the Jira client calls the
network, or if a full read sends anything but those requests.

The safest setup is still a Jira user that can only view. The setup check
warns you if the user you gave it can change items.

## How it reads

1. **Find the fields.** Custom fields have different ids on every Jira site
   (Keel's Team field is `customfield_10001`; yours won't be). The reader asks
   Jira for its field list once and matches the names in your settings
   ("Team", "Start date") to your site's ids. Nothing is hard-coded to Keel.
2. **Find the items.** One search returns just the ids of matching items, up
   to 5,000 per page. The search is your projects, open items plus items
   finished in the last `history_days` (90 by default), plus your
   `extra_filter`.
3. **Fetch the details.** The reader asks for the items 100 at a time, and only
   for the 15 or so fields the rules use, plus each item's recent change
   history. From the history it keeps only when the item joined or left a
   sprint (or gained or lost a sprint label), so a finished sprint can be
   judged on the work planned at its start. Who made each change, and every
   other change, is dropped at once. Descriptions, comments and attachments
   are never requested.
4. **Shrink each item.** `src/jira/normalize.ts` turns Jira's large answer into
   one small `WorkItem` and drops the rest.

For Keel's 99 items that's 2 requests. A company with 3,000 items needs 31.

## Fitting any company's setup

| Thing | Where it can come from |
| --- | --- |
| Status | Jira's own three groups (To Do, In Progress, Done), whatever your statuses are called |
| Team | a field, a component, or a label like `team-payments` |
| Sprint | real Jira sprints, by Jira's sprint id, or labels like `sprint-3` with dates in the settings. Every sprint an item lists is kept, not only the current one |
| Dates | Start date and Due date fields, by name |
| Points | the Story Points or Story point estimate field, if your site has one |

## Being polite to Jira

- **5-minute cache.** Everyone who opens the brief within 5 minutes sees the
  same copy, and Jira isn't asked again.
- **Only what changed.** After that, the reader asks only for items updated
  since the last read, with a minute of overlap in case clocks differ.
- **A full read once a day,** which also drops items that were deleted or
  moved out of the search.
- **At most 4 requests at once.**
- **When Jira says slow down** (HTTP 429), the reader waits as long as Jira
  asks, then doubles the wait on each try, with a little randomness, up to 4
  tries.

## When Jira fails

The brief keeps showing the last good copy with a plain note:

- "Showing data from 10:42. Jira didn't answer."
- "Showing data from 10:42. Can't reach Jira. Check the token and site in your settings."
- "Showing data from 10:42. Jira asked us to slow down. Trying again shortly."

After a failure it waits a minute before asking again. Error messages are
fixed sentences, so they can never contain the token or the email, whatever
Jira sends back.
