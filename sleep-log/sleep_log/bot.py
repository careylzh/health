"""Sleep Log — a Telegram bot that asks every morning for last night's sleep and wake time,
what you're testing for, meds-to-symptom mapping, positive observations, negative observations and
a remark. It writes them to the columns with those headers in the health sheet, and replies with the
past week's average. If today is already
logged, the morning question is skipped. If yesterday's questions were never finished, what was
answered is saved and today's start from the top. /testing, /mapping, /positive, /negative and
/remark add to today's notes at any time.

Run:  python -m sleep_log.bot   (settings come from environment variables / .env, see README)
"""
from __future__ import annotations

import asyncio
import logging
import os
from datetime import date, datetime, time, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

from telegram import Update
from telegram.ext import Application, CommandHandler, ContextTypes, MessageHandler, filters

from .logic import parse_time, split_times
from .sheet import Sheet

BOT_NAME = "Sleep Log"
Q_SLEEP = "🌙 What time did you sleep last night? (e.g. 23:30 or 11.30pm)"
Q_WAKE = "☀️ What time did you wake up?"
Q_TESTING = "🧪 What are you testing for? (or 'skip')"
Q_MAPPING = "💊 Any meds-to-symptom mapping? (or 'skip')"
Q_POSITIVE = "🌱 Any positive observations? (or 'skip')"
Q_NEGATIVE = "🌧 Any negative observations? (or 'skip')"
Q_REMARKS = "📝 Any other remarks? (or 'skip')"
CATCH_UP = timedelta(hours=4)  # ask late (up to 12:00 for 08:00) if the bot was down at ASK_AT
NOTE_STEPS = ("testing", "mapping", "positive", "negative")  # asked in this order, the sheet's order
LOG_STEPS = ("sleep", "wake", *NOTE_STEPS, "remarks")
NOTE_LABELS = {
    "testing": "Testing note", "mapping": "Meds-to-symptom mapping",
    "positive": "Positive observation", "negative": "Negative observation", "remark": "Remark",
}
FLAGS_EVERY = timedelta(minutes=30)  # how often cell colours are copied to the `flags` tab
MAX_ECHO = 3500  # keeps an echoed cell under Telegram's 4096-character message limit
HELP = (
    "I ask at {at} every day.\n"
    "/log — answer now · /week — past 7 days · /cancel — stop asking\n"
    "/testing text · /mapping text · /positive text · /negative text · /remark text"
    " — add to today's notes\n"
    "Send one of those five with no text to see what's there first.\n"
    "If today is already logged, I don't ask that morning.\n"
    "If a day's questions aren't finished, I save what you answered when I ask the next day.\n"
    "Times without am/pm are 24 h. Reply 'skip' to leave one blank."
)

log = logging.getLogger("sleep_log")


def load_env(path: Path) -> None:
    """Tiny .env reader (KEY=value lines) so no extra dependency is needed."""
    if not path.exists():
        return
    for line in path.read_text().splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            k, v = line.split("=", 1)
            os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


def env(name: str, default: str | None = None) -> str:
    v = os.environ.get(name, default)
    if v is None:
        raise SystemExit(f"Missing setting {name} (see .env.example)")
    return v


def today(ctx: ContextTypes.DEFAULT_TYPE) -> date:
    return datetime.now(ctx.bot_data["tz"]).date()


def allowed(update: Update, ctx: ContextTypes.DEFAULT_TYPE) -> bool:
    return update.effective_chat is not None and update.effective_chat.id == ctx.bot_data["chat_id"]


def fmt_week(avg: float | None, n: int) -> str:
    if avg is None:
        return "Past 7 days: no nights logged."
    nights = "night" if n == 1 else "nights"
    return f"Past 7 days: avg {avg:.1f} h ({n} of 7 {nights} logged)."


async def ask(chat_id: int, ctx: ContextTypes.DEFAULT_TYPE) -> None:
    # The date is fixed when asking, so an answer sent after midnight still lands on the right row.
    ctx.chat_data.clear()
    ctx.chat_data.update(step="sleep", day=today(ctx).isoformat(), sleep=None, wake=None,
                         **dict.fromkeys(NOTE_STEPS))
    await ctx.bot.send_message(chat_id, Q_SLEEP)


async def morning(ctx: ContextTypes.DEFAULT_TYPE) -> None:
    """The daily question — skipped when today's row already has sleep and wake time
    (answered earlier with /log, or typed into the sheet by hand)."""
    sheet: Sheet = ctx.bot_data["sheet"]
    day = today(ctx)
    if ctx.chat_data.get("step") in LOG_STEPS and ctx.chat_data.get("day") != day.isoformat():
        # An earlier day's questions were never finished: keep what was answered, then start
        # today's from the top.
        await finish_unfinished(ctx, ctx.job.chat_id)
    try:
        done = await asyncio.to_thread(sheet.logged, day)
    except Exception:  # can't read the sheet: asking is safer than staying silent
        log.exception("couldn't check whether %s is logged; asking anyway", day)
        done = False
    if done:
        log.info("%s already logged; skipping the morning question", day)
        return
    if ctx.chat_data.get("step") in LOG_STEPS:  # an unanswered /remark must not block the question
        log.info("a /log is in progress; not interrupting it")
        return
    await ask(ctx.job.chat_id, ctx)


async def flags_job(ctx: ContextTypes.DEFAULT_TYPE) -> None:
    """Copy cell-colour flags into the `flags` tab the web app reads (decision 0008)."""
    sheet: Sheet = ctx.bot_data["sheet"]
    try:
        n = await asyncio.to_thread(sheet.sync_flags, today(ctx))
    except Exception:
        log.exception("flag sync failed")
        return
    if n is not None:
        log.info("flags tab updated: %s flagged days", n)


async def rollover_job(ctx: ContextTypes.DEFAULT_TYPE) -> None:
    """On 31 Dec, create next year's tab from this year's template (decision 0008)."""
    sheet: Sheet = ctx.bot_data["sheet"]
    try:
        made = await asyncio.to_thread(sheet.ensure_year_tab, today(ctx))
    except Exception as e:
        log.exception("year rollover failed")
        if ctx.bot_data["chat_id"]:
            await ctx.bot.send_message(ctx.bot_data["chat_id"], f"⚠️ Couldn't create next year's tab: {e}")
        return
    if made and ctx.bot_data["chat_id"]:
        await ctx.bot.send_message(ctx.bot_data["chat_id"], f"📅 Created the {made} tab, ready for the new year.")


async def cmd_start(update: Update, ctx: ContextTypes.DEFAULT_TYPE) -> None:
    if not allowed(update, ctx):
        # Lets the owner find their chat id during setup; nobody else can do anything.
        log.info("/start from chat id %s (not the configured chat)", update.effective_chat.id)
        await update.message.reply_text(f"Your chat id is {update.effective_chat.id}.")
        return
    await update.message.reply_text(HELP.format(at=ctx.bot_data["at"]))


async def cmd_log(update: Update, ctx: ContextTypes.DEFAULT_TYPE) -> None:
    if allowed(update, ctx):
        await ask(update.effective_chat.id, ctx)


async def cmd_cancel(update: Update, ctx: ContextTypes.DEFAULT_TYPE) -> None:
    if allowed(update, ctx):
        ctx.chat_data.clear()
        await update.message.reply_text("OK, nothing saved.")


async def cmd_week(update: Update, ctx: ContextTypes.DEFAULT_TYPE) -> None:
    if not allowed(update, ctx):
        return
    sheet: Sheet = ctx.bot_data["sheet"]
    avg, n = await asyncio.to_thread(sheet.week, today(ctx))
    await update.message.reply_text(fmt_week(avg, n))


def note_cmd(kind: str):
    """Handler for the note commands (/testing, /mapping, /positive, …). With text it writes today's cell at once. With
    no text it shows the cell and takes the next message."""

    async def handler(update: Update, ctx: ContextTypes.DEFAULT_TYPE) -> None:
        if not allowed(update, ctx):
            return
        if ctx.chat_data.get("step") == "note":  # a newer note command replaces an unanswered one
            ctx.chat_data.clear()
        day = today(ctx)
        parts = update.message.text.split(None, 1)  # not ctx.args: that would lose line breaks
        if len(parts) == 2:
            await save_note(update, ctx, kind, day, parts[1])
            return
        if ctx.chat_data.get("step") in LOG_STEPS:
            await update.message.reply_text("Finish /log first, or /cancel.")
            return
        sheet: Sheet = ctx.bot_data["sheet"]
        try:
            current = await asyncio.to_thread(sheet.read_note, day, kind)
        except Exception as e:
            log.exception("sheet read failed")
            await update.message.reply_text(f"⚠️ Couldn't read the sheet: {e}")
            return
        ctx.chat_data.update(step="note", note=kind, day=day.isoformat())
        await update.message.reply_text(note_prompt(kind, day, current))

    return handler


def note_prompt(kind: str, day: date, current: str) -> str:
    label, when = NOTE_LABELS[kind], f"{day.day}/{day.month}"
    now = f"{label} for {when}:\n{current[:MAX_ECHO]}" if current else f"No {label.lower()} for {when} yet."
    return f"{now}\n\nSend the text to add (or 'skip')."


async def save_note(update: Update, ctx: ContextTypes.DEFAULT_TYPE, kind: str, day: date, text: str) -> None:
    sheet: Sheet = ctx.bot_data["sheet"]
    try:
        await asyncio.to_thread(sheet.write_note, day, kind, text)
    except Exception as e:  # tell the user rather than failing silently
        log.exception("sheet write failed")
        await update.message.reply_text(f"⚠️ Couldn't update the sheet: {e}")
        return
    await update.message.reply_text(f"{NOTE_LABELS[kind]} saved for {day.day}/{day.month}.")


async def on_text(update: Update, ctx: ContextTypes.DEFAULT_TYPE) -> None:
    if not allowed(update, ctx):
        return
    step = ctx.chat_data.get("step")
    text = update.message.text.strip()
    if step is None:
        await update.message.reply_text("Send /log to record last night.")
        return

    skip = text.lower() in ("skip", "-", "?")
    if step == "note":
        kind, day = ctx.chat_data["note"], date.fromisoformat(ctx.chat_data["day"])
        ctx.chat_data.clear()
        if skip:
            await update.message.reply_text("OK, nothing changed.")
        else:
            await save_note(update, ctx, kind, day, text)
    elif step == "sleep":
        both = split_times(text)
        if len(both) == 2:  # "23:30 7:00" answers both questions at once
            ctx.chat_data.update(sleep=both[0], wake=both[1], step="testing")
            await update.message.reply_text(Q_TESTING)
            return
        t = None if skip else parse_time(text)
        if t is None and not skip:
            await update.message.reply_text("I didn't get that time. Try 23:30 or 11.30pm (or 'skip').")
            return
        ctx.chat_data.update(sleep=t, step="wake")
        await update.message.reply_text(Q_WAKE)
    elif step == "wake":
        t = None if skip else parse_time(text)
        if t is None and not skip:
            await update.message.reply_text("I didn't get that time. Try 07:00 or 7am (or 'skip').")
            return
        ctx.chat_data.update(wake=t, step="testing")
        await update.message.reply_text(Q_TESTING)
    elif step == "testing":
        ctx.chat_data.update(testing=None if skip else text, step="mapping")
        await update.message.reply_text(Q_MAPPING)
    elif step == "mapping":
        ctx.chat_data.update(mapping=None if skip else text, step="positive")
        await update.message.reply_text(Q_POSITIVE)
    elif step == "positive":
        ctx.chat_data.update(positive=None if skip else text, step="negative")
        await update.message.reply_text(Q_NEGATIVE)
    elif step == "negative":
        ctx.chat_data.update(negative=None if skip else text, step="remarks")
        await update.message.reply_text(Q_REMARKS)
    elif step == "remarks":
        await save(update, ctx, None if skip else text)


async def write_answers(ctx: ContextTypes.DEFAULT_TYPE, data: dict, remarks: str | None) -> list[str] | None:
    """Write a /log's answers to the row for its day. None if nothing was answered; otherwise the
    lines that say what was saved. Raises if the sheet can't be written."""
    sheet: Sheet = ctx.bot_data["sheet"]
    day = date.fromisoformat(data["day"])
    sleep, wake = data.get("sleep"), data.get("wake")
    notes = {k: data.get(k) for k in NOTE_STEPS}
    if sleep is None and wake is None and remarks is None and not any(notes.values()):
        return None
    old = ("", "", "")
    if sleep is not None or wake is not None or remarks is not None:
        old = await asyncio.to_thread(sheet.write_entry, day, sleep, wake, remarks)
    for kind, text in notes.items():
        if text is not None:  # added below any existing text in that cell
            await asyncio.to_thread(sheet.write_note, day, kind, text)
    lines = [f"Saved {day.day}/{day.month}: slept {sleep or '—'}, woke {wake or '—'}."]
    replaced = [f"{lbl} was {o}" for lbl, o, new in (("sleep", old[0], sleep), ("wake", old[1], wake)) if o and new]
    if replaced:
        lines.append("(" + ", ".join(replaced) + ")")
    saved = [NOTE_LABELS[k] for k, v in notes.items() if v is not None]
    if saved:
        lines.append(" and ".join(filter(None, [", ".join(saved[:-1]), saved[-1]])) + " saved.")
    if remarks is not None:
        lines.append("Remark added." if old[2].strip() and old[2].strip() != remarks.strip() else "Remark saved.")
    return lines


async def save(update: Update, ctx: ContextTypes.DEFAULT_TYPE, remarks: str | None) -> None:
    data = dict(ctx.chat_data)
    ctx.chat_data.clear()
    sheet: Sheet = ctx.bot_data["sheet"]
    try:
        lines = await write_answers(ctx, data, remarks)
        if lines is None:
            await update.message.reply_text("Nothing to save.")
            return
        avg, n = await asyncio.to_thread(sheet.week, today(ctx))
    except Exception as e:  # tell the user rather than failing silently
        log.exception("sheet write failed")
        await update.message.reply_text(f"⚠️ Couldn't update the sheet: {e}")
        return
    lines.append(fmt_week(avg, n))
    await update.message.reply_text("\n".join(lines))


async def finish_unfinished(ctx: ContextTypes.DEFAULT_TYPE, chat_id: int) -> None:
    """Save whatever was answered of an earlier day's unfinished /log, then forget it."""
    data = dict(ctx.chat_data)
    ctx.chat_data.clear()
    log.info("closing an unfinished /log for %s", data.get("day"))
    try:
        lines = await write_answers(ctx, data, None)
    except Exception as e:
        log.exception("sheet write failed")
        await ctx.bot.send_message(chat_id, f"⚠️ Couldn't save yesterday's unfinished answers: {e}")
        return
    if lines:
        await ctx.bot.send_message(chat_id, "Yesterday's questions weren't finished. " + "\n".join(lines))


async def post_init(app: Application) -> None:
    try:
        await app.bot.set_my_name(BOT_NAME)
    except Exception:  # rate-limited or unchanged; the BotFather name still applies
        log.info("set_my_name skipped")


def main() -> None:
    load_env(Path(__file__).resolve().parent.parent / ".env")
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    logging.getLogger("httpx").setLevel(logging.WARNING)  # its log lines contain the bot token

    tz = ZoneInfo(env("TIMEZONE", "Asia/Singapore"))
    hh, mm = (int(x) for x in env("ASK_AT", "08:00").split(":"))
    chat_id = int(env("TELEGRAM_CHAT_ID", "0") or 0)
    gid = env("SHEET_FALLBACK_GID", "483177940")

    app = Application.builder().token(env("TELEGRAM_BOT_TOKEN")).post_init(post_init).build()
    app.bot_data.update(
        tz=tz,
        at=f"{hh:02d}:{mm:02d}",
        chat_id=chat_id,
        sheet=Sheet(
            env("SHEET_ID", "12db7k6f9WWKvmAUTc88vLocgiRUHWAgPxtoF8DnjGEU"),
            env("GOOGLE_CREDENTIALS_FILE", "service-account.json"),
            int(gid) if gid else None,
        ),
    )
    app.add_handler(CommandHandler("start", cmd_start))
    app.add_handler(CommandHandler("log", cmd_log))
    app.add_handler(CommandHandler("week", cmd_week))
    app.add_handler(CommandHandler("cancel", cmd_cancel))
    for kind in NOTE_LABELS:
        app.add_handler(CommandHandler(kind, note_cmd(kind)))
    app.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, on_text))

    # Sheet upkeep runs even without a chat id: flags every 30 min, the year tab daily + at start.
    app.job_queue.run_repeating(flags_job, interval=FLAGS_EVERY, first=30, name="flags")
    app.job_queue.run_daily(rollover_job, time(0, 10, tzinfo=tz), name="rollover",
                            job_kwargs={"misfire_grace_time": 23 * 3600, "coalesce": True})
    app.job_queue.run_once(rollover_job, 60, name="rollover-catch-up")

    if chat_id:
        # misfire grace: if the machine was asleep at 8:00, still ask when it wakes (same morning).
        app.job_queue.run_daily(
            morning, time(hh, mm, tzinfo=tz), chat_id=chat_id, name="morning",
            job_kwargs={"misfire_grace_time": int(CATCH_UP.total_seconds()), "coalesce": True},
        )
        # If the bot (re)starts after ASK_AT but within the catch-up window, ask now — morning()
        # still skips it when today is already logged.
        now = datetime.now(tz)
        ask_at = now.replace(hour=hh, minute=mm, second=0, microsecond=0)
        if ask_at < now < ask_at + CATCH_UP:
            app.job_queue.run_once(morning, 5, chat_id=chat_id, name="catch-up")
    else:
        log.warning("TELEGRAM_CHAT_ID not set: send /start to the bot to get it, then restart.")
    app.run_polling(allowed_updates=Update.ALL_TYPES)


if __name__ == "__main__":
    main()
