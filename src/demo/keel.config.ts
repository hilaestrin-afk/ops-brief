// The Keel demo settings, written exactly as a company would write ops-brief.config.yaml.
// Kept as text here so it ships inside the app with no file reads.
export const keelConfigText = `
# Settings for the Keel demo. Keel is a made-up security company used to
# show Ops Brief working; its Jira has no real sprints yet, so sprints come
# from labels. Everything else uses the defaults.
title: Keel weekly brief
time_zone: Asia/Jerusalem

jira:
  projects: [KAN]
  # Jira's own three sample items, not part of Keel.
  extra_filter: key not in (KAN-1, KAN-2, KAN-3)

sprints:
  source: labels
  dates:
    - { label: sprint-1, start: 2026-12-10, end: 2026-12-23 }
    - { label: sprint-2, start: 2027-01-04, end: 2027-01-15 }
    - { label: sprint-3, start: 2027-01-18, end: 2027-01-29 }
    - { label: sprint-4, start: 2027-02-01, end: 2027-02-12 }
    - { label: sprint-5, start: 2027-02-15, end: 2027-02-26 }
    - { label: sprint-6, start: 2027-03-01, end: 2027-03-12 }
    - { label: sprint-7, start: 2027-03-15, end: 2027-03-26 }
  # Keel's items were all made on Dec 17, during Sprint 1, so their history
  # would say none of Sprint 1 was planned at its start. A real company
  # leaves this out and the plan comes from each item's history.
  scope_at_start: listed
`;
