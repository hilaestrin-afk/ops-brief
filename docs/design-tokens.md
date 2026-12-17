# Design tokens

The look is retro, warm and to the point: ink on paper, one lime accent, and a
monospace face for numbers. All of it is defined once, in
`src/app/globals.css`, so the screens never use a raw colour.

## Colour

| Token | Value | Used for |
| --- | --- | --- |
| paper | `#F2EEE4` | background (light theme) |
| ink | `#16151A` | text and borders (light theme) |
| lime | `#C9F24D` | the one accent: fills and marks, never text on a light background |
| rust | `#B8461A` | blocked |
| amber | `#F2B33D` | at risk, as a fill with ink text |

The dark theme swaps paper and ink and follows the viewer's system setting.

## Status: shape, word and colour

A flag never relies on colour alone, so it reads in black and white and for
colour-blind readers.

| Flag | Mark | Look |
| --- | --- | --- |
| Escalation | ▲ | ink with lime |
| Blocked | ■ | rust |
| At risk | ◆ | amber |
| Stuck | ● | filled dot |
| Watch | ○ | outline |
| On track | ✓ | plain |
| Concern (team sprints) | ▼ | rust |

(`src/design/status.ts`)

## Type, spacing, corners

- **Archivo** for headings and text (its wide cut for headings) and **IBM Plex
  Mono** for numbers, labels and Jira keys. Both are free under the SIL Open
  Font License and ship with the app, so no font service sees your visitors.
- Sizes from 12 to 24px. Spacing in 4px steps (4, 8, 12, 16, 24, 32).
- Corners of 4 to 6px with thin ink borders.
