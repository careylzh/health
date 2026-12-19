# Pink of Health 🌸

A small, mobile-first page for showing my recent health log to doctors and friends in under a
minute. It reads live from my Google Sheet (one tab per year) and shows:

- **Medication milestones**: five key decisions on a timeline (names behind a passcode)
- **Three numbers**: average sleep, broken nights, nights logged
- **Day by day**: when I slept, with mood, appetite and body lined up underneath
- **Sleep calendar**: hours per night at a glance

English / 中文 toggle in the corner. Works on phone, iPad and desktop.

**Live:** https://careylzh.github.io/health/

## Run locally
```bash
npm ci
npm run dev      # http://localhost:5173/health/
npm test
```

## How the sheet is read
- Tab = the current year (`2026`, then `2027` automatically next year); last year's tab is merged
  so "past week" works across New Year.
- Columns used: `Dates`, `Duration slept last night(estimated)`, `Sleep time`, `Wake time`,
  `Positive Observations`, `Negative observations`, `remarks`.
- Extra sleep like "went back to sleep from 6.30-10am" in the notes is added to that night.
- Rules and edge cases: [docs/decisions/0002-data-source.md](docs/decisions/0002-data-source.md).

## For coding agents
Start at [AGENTS.md](AGENTS.md) (Codex, Claude Code, anything else).
