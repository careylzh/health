# Sleep Log — Telegram bot

Every morning at **08:00** (Asia/Singapore) the bot asks:

1. 🌙 What time did you sleep last night?
2. ☀️ What time did you wake up?
3. 🧪 What are you testing for?
4. 💊 Any meds-to-symptom mapping?
5. 🌱 Any positive observations?
6. 🌧 Any negative observations?
7. 📝 Any other remarks?

It writes the answers to today's row in the health sheet, under **Sleep time**, **Wake time**,
**What you’re testing for**, **Meds-to-Symptom Mapping**, **Positive Observations**, **Negative
observations** and **remarks**. It finds each column by its header, so columns can move, but don't
rename those headers (decision 0010). Then it replies with the **average sleep over the
past 7 days**:

```
Saved 3/11: slept 23:30, woke 07:00.
Remark saved.
Past 7 days: avg 6.8 h (5 of 7 nights logged).
```

- **Already logged → no question.** If today's row already has a sleep and a wake time (from
  `/log` earlier, or typed into the sheet), the 08:00 question is skipped. If the bot was down at
  08:00, it asks when it starts, up to 12:00.
- **Unfinished → saved next morning.** If you never finish a day's questions, the next morning
  saves what you did answer to that day's row, tells you, and starts again from the sleep question.
- **Notes, observations and remarks** are added on a new line below any text already in the cell. The bot
  never replaces what you typed. `skip` leaves that cell as it is.

- **Today's row** is the row dated today (the row for the night that just ended). If today has no
  row, the bot puts the date in the first empty row after the last dated one.
- **Times:** `23:30`, `23.30`, `2330`, `11.30pm`, `7am`. Without am/pm it reads a 24-hour clock.
  You can send both times in one message (`23:30 7:00`). `skip` leaves that cell as it is.
- **Weekly average:** the 7 days ending today, counting logged nights only. It uses the same rule
  as the website: the Duration column if it is above 0, otherwise the time from sleep to wake. Extra naps
  in the notes are not counted. A night with no entry is left out, not counted as 0.
- Commands: `/log` asks now · `/week` shows the average · `/cancel` stops asking.
- **Edit today's notes at any time:**
  | Command | Column | What it does |
  |---|---|---|
  | `/testing text` | What you’re testing for | Adds on a new line below the existing text. |
  | `/mapping text` | Meds-to-Symptom Mapping | Adds on a new line below the existing text. |
  | `/remark text` | remarks | Adds on a new line below the existing text. |
  | `/positive text` | Positive Observations | Adds on a new line below the existing text. |
  | `/negative text` | Negative observations | Adds on a new line below the existing text. |

  Send one with no text to see the cell first. Your next message is then used as the text (`skip`
  changes nothing). "Today" is today's row, the same row `/log` writes.
- **Sheet upkeep (decision 0008):**
  - Every 30 min it copies the year tabs' red/green highlights into a `flags` tab for the website's
    Highlighted days page: date and flag, plus for green rows a short note (the pharmacology
    cell, else the positive observation), which the site shows only behind the passcode. Don't edit that tab by hand; the next sync
    overwrites it.
  - On 31 Dec (checked daily at 00:10 and at start-up) it creates next year's tab from this
    year's. Entries and colours are cleared and every date is filled in. It messages you when done.
- Only your own chat (`TELEGRAM_CHAT_ID`) can use it. Anyone else gets their chat id back and
  nothing else.

## Setup (one time)

1. **Bot:** in Telegram, message **@BotFather** → `/newbot` → name **Sleep Log**, plus a username
   ending in `bot`. Copy the token. (The bot also sets its name to "Sleep Log" when it starts.)
2. **Google service account** (lets the bot write to the sheet):
   - console.cloud.google.com → create a project → enable the **Google Sheets API**.
   - IAM → Service accounts → create one → Keys → *Add key* → JSON. Save the file here as
     `service-account.json`. It is gitignored. **Never commit it.**
   - Open the sheet → **Share** → paste the service account's email
     (`…@….iam.gserviceaccount.com`) → **Editor**.
3. **Install and configure:**
   ```bash
   cd sleep-log
   python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
   cp .env.example .env        # paste the bot token
   .venv/bin/python -m sleep_log.bot
   ```
   Send `/start` to your bot. It replies with your chat id. Put that in `.env` as
   `TELEGRAM_CHAT_ID`, restart the bot, then send `/log` to try the full flow.

## Keeping it running

The bot has to be running at 08:00, because it polls Telegram and has no webhook or public URL.

**It runs on a DigitalOcean droplet** (decision 0004): `sleep-log-tele-bot`, `165.245.190.59`,
Ubuntu 24.04, SGP1, 512 MB + 1 GB swap. It runs as the `sleeplog` user from `/opt/sleep-log`
under systemd (`deploy/sleep-log.service`), which restarts it on crash and starts it on boot.
**Do not run it on the Mac too.** Two pollers fight over updates (Telegram 409 Conflict).

- **Ship a change:** push to `main`. GitHub Actions runs the tests, then deploys (decision 0007).
  One-time setup: run `deploy/setup-actions-deploy.sh` on the Mac.
- **From the Mac:** `deploy/deploy.sh` also copies `.env`, `service-account.json` and the systemd
  unit. Use it when any of those change.
- **Logs / status:** `ssh root@165.245.190.59 journalctl -u sleep-log -f` ·
  `systemctl status sleep-log`.
- **New droplet from scratch:** as root, add swap (`fallocate -l 1G /swapfile`, then `mkswap`,
  `swapon` and an fstab line). Run `apt install python3-venv rsync`, then
  `useradd --system --home /opt/sleep-log --shell /usr/sbin/nologin sleeplog`. Create
  `/opt/sleep-log` owned by `sleeplog`, then run `sudo -u sleeplog python3 -m venv
  /opt/sleep-log/.venv`, then `deploy/deploy.sh root@NEW_IP` and
  `systemctl enable sleep-log`.

`com.careylzh.sleeplog.plist` (launchd on the Mac) is kept only for reference. The Mac is not on
24/7, so don't use it for hosting.

## Tests

```bash
.venv/bin/pip install -r requirements-dev.txt
.venv/bin/python -m pytest -q
```
Tests use synthetic rows and a fake sheet and Telegram. They need no network or credentials.
