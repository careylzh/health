# 0011 — One page, pictures first; medication milestones replace the TCM day counter
**Date:** 2026-12-19 · **Status:** accepted; replaces the drawer pages of 0008 and the counter, comparison and green-note list of 0009

## Context
Carey asked to stop tracking "days since I started TCM" and show a timeline of 4–5 important
medication milestones instead, to remove everything else on the page, to show the sheet with fewer
words and more graphs, and to cut the app down to a single page.

## Decision
- **One scrolling page:** milestone timeline → three numbers → day by day → sleep calendar. No drawer,
  no pages, no bullets. The range dropdown and EN/中文 toggle stay.
- **Day by day** gives every day one column: sleep drawn at its clock time, then mood, appetite, body
  and red days beneath it, plus lithium and mirtazapine when unlocked. Milestones in range are numbered.
- **Five milestones**, picked by hand as rules in `src/data/milestones.ts`. **Dates are read live from
  the sheet**, never written in this public repo. A row that can't be found shows "Date needed".
- The rules point at fixed history tabs by sheet id. This is the one exception to "never hard-code a
  year": those rows are in the past and don't move.
- They are read through the sheet's CSV **export**, not gviz. gviz blanks date cells that hold a range.
- **Medication names stay behind the passcode** (0008). Locked, the timeline shows dates and
  "Medication change" only.
- Green highlights are no longer drawn: they have no fixed meaning (0009).
- A night over 16 h is marked "?" and doesn't stretch the chart. The number is not changed and still
  counts in the average; fix it in the sheet.
- Chart colours: sleep `#4a5fa8`, good `#2fa374`, hard `#a3195b` (checked together for colour blindness).
  Good is drawn above the line and hard below it, so colour is never the only cue.

## Consequences
- Rewording a milestone's row in the sheet can lose its date. Change the rule with it.
- To swap a milestone, edit `RULES` and its text in `src/i18n.ts` (both languages).
