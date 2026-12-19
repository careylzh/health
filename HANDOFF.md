# HANDOFF — current state

Rules and commands → [AGENTS.md](AGENTS.md). Open work → [TODO.md](TODO.md). History →
[CHANGELOG.md](CHANGELOG.md). This file is only **what is true right now** — rewrite it, don't append.

## Deployed
| Where | Version | Note |
|---|---|---|
| GitHub Pages — https://careylzh.github.io/health/ | see `package.json` | deployed by `.github/workflows/deploy.yml` on every push to `main` |
| Sleep Log bot — DigitalOcean droplet `sleep-log-tele-bot` (165.245.190.59) | `main` @ deploy time | systemd `sleep-log`; push to `main` deploys via GitHub Actions (decision 0007; first run green 2026-11-09), or `sleep-log/deploy/deploy.sh` from the Mac |

## State (2026-11-04)
- Agent structure in place (AGENTS.md + role briefs + Claude wrappers).
- Feature 1 built and pushed: four snap-scrolling screens — average hours (hero), night-by-night
  stacked chart with quality dots, broken-sleep count, and four at-a-glance bullets. Range dropdown
  (7/14/30/90 days), EN/中文 toggle, refresh button. 2026-11-06: the chart has a Total / Broken /
  Back-to-sleep view toggle (decision 0002). The symbol is now a medical cross, not hearts
  (decision 0005). 74 Vitest tests.
- Verified 2026-11-02: preview build against the LIVE sheet at 375 px and 800 px, EN + 中文; month
  average 7.5 h over 22 logged nights hand-checked against the sheet. Not yet walked on a real
  phone/iPad (TODO #1).
- No backend: the browser fetches the sheet CSV on every load (see decision 0002).
- `sleep-log/` (2026-11-03): **Sleep Log** Telegram bot (@clzhsleeplogbot). It asks for sleep and
  wake time at 08:00 SGT, writes F/G and replies with the 7-day average (decision 0003). Verified
  2026-11-03: `/log` wrote 22:00 / 03:00 to the 3/11 row of the live sheet, and the sheet's formula
  set Duration to 5.00. Service account `sleep-log@sleep-log-513522.iam.gserviceaccount.com` has
  Editor access. The token and key live only in `sleep-log/.env` and `service-account.json`
  (gitignored; on Carey's Mac and the droplet). 2026-11-04: added a remarks question (column I) and skips the
  08:00 question when today is already logged (34 pytest tests; checked read-only against the live
  sheet). **Deployed 2026-11-04** on the DigitalOcean droplet
  (decision 0004). Verified: systemd active and enabled, scheduler added the `morning` job, the droplet
  read the sheet's tab list with the service account, and Telegram returned a 409 to a second poller.
  **Not yet seen:** a real 08:00 SGT question (first one due 2026-11-05).
  2026-11-09: added `/remark`, `/positive` and `/negative`, which add to columns I, C and D. 49
  pytest tests.

- 2026-11-18 (branch `drawer-pages`): a ☰ drawer with Highlighted days and a passcode-gated
  Medication page, plus bot jobs for the `flags` tab (every 30 min) and the 31 Dec year-tab
  copy (decision 0008).
  - Verified: 459 Vitest + 62 pytest tests; build green; walked at 375 px in EN and 中文.
  - The 375 px walk used a throwaway local passcode (reverted) and fake flag rows injected in the
    browser (the `flags` tab doesn't exist yet).
  - Read-only checks against the live sheet: the colour key gives 1 severe / 11 no-sleep /
    27 good days; lithium runs read 400 mg from 24 Sep, missed 12–28 Oct, 200 mg from 1 Nov.
  - **Not yet seen:** the bot writing the `flags` tab, the real rollover, the passcode set by Carey.

- 2026-11-18 (branch `green-tcm`): Green replaces "Good sign". Behind the passcode: TCM day
  counter, before/since table, green-day notes. Blank pharmacology = no change (decision 0009).
  - Verified: 468 Vitest + 64 pytest tests; build green; walked at 375 px in EN and 中文 with a
    throwaway passcode (reverted) and fake new-format flags.
  - Read-only dry run of the bot against the live sheet: 7 green notes read correctly.
  - **Not yet seen:** the deployed bot writing the Note column.

- 2026-12-09: the morning questions go sleep → wake → positive → negative → remarks. An unfinished
  earlier day's answers are saved at the next morning question, then today starts over. 69 pytest tests.
  - **Not yet seen:** the deployed bot asking the new questions in Telegram.

- 2026-12-19: two new sheet columns (C testing for, D mapping) and two new morning questions before
  positive. The bot finds columns by header, so column letters in older entries here are out of date
  (decision 0010). 74 pytest tests.
  - **Not yet seen:** the deployed bot asking the new questions in Telegram.

- 2026-12-19: the site is one visual page (decision 0011). This replaces the four screens, drawer and
  Medication page described above.
  - Verified: 409 Vitest tests; build green; walked against the live sheet at 375 px (EN, 中文, locked,
    unlocked, 30 and 90 days) and 1200 px. All five milestones found their dates.
  - **Not yet seen:** a real phone.

- 2026-12-19: sheet column D is now **Intended side effects (TCM/allopathic)**; mapping is E and the
  rest moved one right. The site draws it (decision 0012); the bot neither asks for nor writes it.
  - **Not yet seen:** a real entry on the live site (the column was empty at deploy).

## Next
Top of [TODO.md](TODO.md).
