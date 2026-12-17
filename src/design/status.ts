/**
 * The five flag levels and how each one shows.
 * Every flag has a shape, a word and a colour, so it reads in black and
 * white, for colour-blind readers and in a screen reader alike.
 */
export const statusStyles = {
  escalation: { mark: "▲", word: "Escalation", tone: "escalation" },
  blocked: { mark: "■", word: "Blocked", tone: "blocked" },
  at_risk: { mark: "◆", word: "At risk", tone: "at-risk" },
  stuck: { mark: "●", word: "Stuck", tone: "watch" },
  watch: { mark: "○", word: "Watch", tone: "watch" },
  on_track: { mark: "✓", word: "On track", tone: "on-track" },
  /** Sprint health only: a team that missed its plan in each of the last few sprints. */
  concern: { mark: "▼", word: "Concern", tone: "blocked" },
} as const;

export type FlagLevel = keyof typeof statusStyles;
