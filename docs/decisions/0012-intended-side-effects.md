# 0012 — Intended side effects: sheet column and chart
**Date:** 2026-12-19 · **Status:** accepted; amends the column letters in 0010

## Context
Carey added a sheet column for the intended side effects of the medicine being tested (TCM or
allopathic), asked to see it on the web page, and wanted no change to the bot.

## Decision
- Column D is **Intended side effects (TCM/allopathic)**; mapping is E, positive F, and so on. The site
  finds it by "intended side effect". The bot ignores it.
- Each effect is a row, with a mark on every day it was written, lined up with the day chart. Effects are
  split on commas, semicolons, new lines or " / ".
- A blank day is "not noted": nothing is carried forward. An intended effect is never counted as a
  mood, appetite or body observation.
- The text is verbatim notes, so it stays behind the passcode (0008). Locked, rows read "Effect 1", "Effect 2".
- At most six rows show (the newest), with "+n" for the rest.

## Consequences
- The same effect worded two ways makes two rows; write it the same way each day.
