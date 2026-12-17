# Accessibility

Ops Brief aims for WCAG 2.1 AA on every screen, in light and dark mode.
The checks run in CI on every change ("Browser tests, light and dark").

## What's tested automatically

| Check | How | File |
| --- | --- | --- |
| WCAG 2.1 A and AA rules | axe-core on all 6 screens | `e2e/accessibility.spec.ts` |
| Text contrast | our own check, every text node, against the real background | `e2e/contrast.spec.ts` |
| Keyboard | the first Tab lands on "Skip to the brief", Enter jumps to the content, every screen is reachable from the keyboard | `e2e/accessibility.spec.ts` |
| Focus | the focus outline is visible and at least 2 pixels | `e2e/accessibility.spec.ts` |
| Reflow | at 320 pixels wide nothing scrolls sideways | `e2e/accessibility.spec.ts` |

## Why a separate contrast check

axe can't judge contrast over the paper texture in the background, so it
marks those as "needs review" instead of passing or failing them. The
contrast test blends the background layers itself and requires 4.5:1 for
text and 3:1 for large text. The lowest ratio today is 4.61:1, the small
"Blocked" tag on Open issues in light mode.

## Built in

- Every page has `lang="en"`, one main heading, a skip link and landmarks.
- Bars and charts are drawn for the eye and hidden from screen readers; the
  same numbers are in the text next to them.
- Tables have a caption for screen readers and column headers.
- Links to Jira say they open in a new tab.
- Colour is never the only signal: every flag has a word.

## Found and fixed in the Day 6 review

- At phone width (320 pixels) the Teams table pushed the page sideways,
  because screen-reader-only text escaped its scrolling box. Fixed and now
  tested on every screen.

## Known and accepted

- The small "i" next to "No team" on the Setup check screen has the name
  "What No team means" for screen readers. axe asks for the visible text to be
  part of the name, but the "i" is a symbol, not a word, so the full question
  is clearer.

## Still to do

- A hands-on run-through with real screen readers (VoiceOver on a Mac or
  iPhone, NVDA on Windows). The automatic checks cover names, roles,
  headings and tables, but not how it actually sounds.

Something hard to use? Open an issue, or report it privately as in
[SECURITY.md](../SECURITY.md) if it's sensitive.
