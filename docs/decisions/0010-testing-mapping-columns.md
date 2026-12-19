# 0010 — Testing and mapping columns; the bot finds columns by header
**Date:** 2026-12-19 · **Status:** accepted; amends the column letters in 0003 and 0008

## Context
Carey asked for two new columns before Positive Observations, "What you’re testing for" and
"Meds-to-Symptom Mapping", and for the bot to ask for both before the positive observations. The
bot used fixed letters (C, D, E, F, G, I), so inserting columns would have broken its writes, week
average, colour flags and yearly rollover.

## Decision
- The year tab is now: A date, B pharmacology, **C testing for, D mapping**, E positive, F negative,
  G duration, H sleep time, I wake time, J reasons, K remarks.
- The bot finds every column except the date by its **header text** (`COLUMN_KEYS` in
  `sleep_log/logic.py`), as the website already did. Both layouts work. If a header it needs is
  missing, it refuses to write and says which one.
- Morning questions: sleep → wake → testing → mapping → positive → negative → remarks. `/testing` and
  `/mapping` add to today's cells, like the other note commands.
- Colour flags ignore the two new columns' colours, so old rows keep the flags they had.
- The website does not read or show either column.

## Consequences
- Columns can be added or moved freely, but **renaming** a header can stop the bot writing to it.
  Keep the key phrases: "testing for", "symptom mapping", "positive", "negative", "duration",
  "sleep time", "wake time", "remark", "pharm".
- Like the rest of the sheet, the new columns can be read by anyone with the sheet link.
