"""Conversation flow with a fake sheet and fake Telegram objects (no network, no credentials)."""
import asyncio
from datetime import date
from types import SimpleNamespace
from zoneinfo import ZoneInfo

from sleep_log import bot

CHAT = 42


class FakeSheet:
    def __init__(self, logged=False):
        self.writes = []
        self.is_logged = logged
        self.notes = {}  # kind -> current cell text
        self.note_writes = []

    def read_note(self, day, kind):
        return self.notes.get(kind, "")

    def write_note(self, day, kind, text):
        self.note_writes.append((day, kind, text))

    def write_entry(self, day, sleep, wake, remarks):
        self.writes.append((day, sleep, wake, remarks))
        return ("23:00", "", "")

    def logged(self, day):
        return self.is_logged

    def week(self, today):
        return (7.25, 5)


class FakeBot:
    def __init__(self):
        self.sent = []

    async def send_message(self, chat_id, text):
        self.sent.append(text)


def make(chat_id=CHAT):
    sheet, fbot = FakeSheet(), FakeBot()
    ctx = SimpleNamespace(
        bot=fbot, chat_data={},
        bot_data={"tz": ZoneInfo("Asia/Singapore"), "chat_id": CHAT, "sheet": sheet, "at": "08:00"},
        job=SimpleNamespace(chat_id=CHAT),
    )
    replies = []

    def update(text):
        async def reply_text(t):
            replies.append(t)
        return SimpleNamespace(effective_chat=SimpleNamespace(id=chat_id),
                               message=SimpleNamespace(text=text, reply_text=reply_text))
    return ctx, sheet, fbot, replies, update


def test_morning_flow_writes_and_reports_week():
    ctx, sheet, fbot, replies, update = make()
    asyncio.run(bot.morning(ctx))
    assert fbot.sent == [bot.Q_SLEEP]
    asyncio.run(bot.on_text(update("11.30pm"), ctx))
    assert replies[-1] == bot.Q_WAKE
    asyncio.run(bot.on_text(update("7am"), ctx))
    assert replies[-1] == bot.Q_TESTING
    asyncio.run(bot.on_text(update("earlier dinner"), ctx))
    assert replies[-1] == bot.Q_MAPPING
    asyncio.run(bot.on_text(update("X -> dry mouth"), ctx))
    assert replies[-1] == bot.Q_POSITIVE
    asyncio.run(bot.on_text(update("calm"), ctx))
    assert replies[-1] == bot.Q_NEGATIVE
    asyncio.run(bot.on_text(update("headache"), ctx))
    assert replies[-1] == bot.Q_REMARKS and not sheet.writes and not sheet.note_writes
    asyncio.run(bot.on_text(update("woke once at 3"), ctx))
    day, s, w, r = sheet.writes[0]
    assert (s, w, r) == ("23:30", "07:00", "woke once at 3")
    assert isinstance(day, date)
    assert "slept 23:30, woke 07:00" in replies[-1]
    assert "sleep was 23:00" in replies[-1]
    assert [w[1:] for w in sheet.note_writes] == [
        ("testing", "earlier dinner"), ("mapping", "X -> dry mouth"), ("positive", "calm"), ("negative", "headache")]
    assert all(w[0] == day for w in sheet.note_writes)
    assert "Testing note, Meds-to-symptom mapping, Positive observation and Negative observation saved." in replies[-1]
    assert "avg 7.2 h (5 of 7 nights logged)" in replies[-1]
    assert ctx.chat_data == {}


def test_both_times_in_one_message_and_bad_input():
    ctx, sheet, _, replies, update = make()
    asyncio.run(bot.morning(ctx))
    asyncio.run(bot.on_text(update("dunno"), ctx))
    assert "didn't get" in replies[-1] and not sheet.writes
    asyncio.run(bot.on_text(update("23:30 06:45"), ctx))
    assert replies[-1] == bot.Q_TESTING
    for _ in range(5):
        asyncio.run(bot.on_text(update("skip"), ctx))
    assert sheet.writes[0][1:] == ("23:30", "06:45", None)
    assert not sheet.note_writes


def test_skip_leaves_cell_unchanged():
    ctx, sheet, _, _, update = make()
    asyncio.run(bot.morning(ctx))
    asyncio.run(bot.on_text(update("skip"), ctx))
    asyncio.run(bot.on_text(update("07:00"), ctx))
    for _ in range(5):
        asyncio.run(bot.on_text(update("skip"), ctx))
    assert sheet.writes[0][1:] == (None, "07:00", None)


def test_strangers_cannot_write():
    ctx, sheet, _, replies, update = make(chat_id=999)
    ctx.chat_data.update(step="wake", day="2026-11-03", sleep="23:00")
    asyncio.run(bot.on_text(update("07:00"), ctx))
    assert not sheet.writes and not replies


def test_morning_question_skipped_when_today_already_logged():
    ctx, sheet, fbot, _, _ = make()
    sheet.is_logged = True
    asyncio.run(bot.morning(ctx))
    assert fbot.sent == [] and ctx.chat_data == {}


def test_morning_does_not_interrupt_a_log_in_progress():
    ctx, sheet, fbot, _, update = make()
    asyncio.run(bot.cmd_log(update("/log"), ctx))
    asyncio.run(bot.on_text(update("23:00"), ctx))
    asyncio.run(bot.morning(ctx))
    assert fbot.sent == [bot.Q_SLEEP] and ctx.chat_data["step"] == "wake"


def test_morning_asks_when_sheet_check_fails():
    ctx, sheet, fbot, _, _ = make()
    def boom(day):
        raise RuntimeError("network")
    sheet.logged = boom
    asyncio.run(bot.morning(ctx))
    assert fbot.sent == [bot.Q_SLEEP]


def test_remark_only_is_saved():
    ctx, sheet, _, replies, update = make()
    asyncio.run(bot.morning(ctx))
    for _ in range(6):
        asyncio.run(bot.on_text(update("skip"), ctx))
    asyncio.run(bot.on_text(update("napped 2pm"), ctx))
    assert sheet.writes[0][1:] == (None, None, "napped 2pm")
    assert "Remark saved." in replies[-1]


def run_cmd(kind, update, ctx, text):
    asyncio.run(bot.note_cmd(kind)(update(text), ctx))


def test_remark_with_text_saves():
    ctx, sheet, _, replies, update = make()
    run_cmd("remark", update, ctx, "/remark new words")
    assert sheet.note_writes[0][1:] == ("remark", "new words")
    assert "Remark saved" in replies[-1]
    assert ctx.chat_data == {}


def test_positive_and_negative_add_and_keep_line_breaks():
    ctx, sheet, _, replies, update = make()
    run_cmd("positive", update, ctx, "/positive slept well\nfelt calm")
    run_cmd("negative", update, ctx, "/negative@clzhsleeplogbot headache")
    assert [w[1:] for w in sheet.note_writes] == [
        ("positive", "slept well\nfelt calm"),
        ("negative", "headache"),
    ]
    assert "Negative observation saved" in replies[-1]


def test_bare_command_shows_cell_then_next_message_writes():
    ctx, sheet, _, replies, update = make()
    sheet.notes["remark"] = "earlier words"
    run_cmd("remark", update, ctx, "/remark")
    assert "earlier words" in replies[-1] and "to add" in replies[-1] and not sheet.note_writes
    asyncio.run(bot.on_text(update("more words"), ctx))
    assert sheet.note_writes[0][1:] == ("remark", "more words")
    assert ctx.chat_data == {}


def test_bare_command_skip_changes_nothing():
    ctx, sheet, _, replies, update = make()
    run_cmd("positive", update, ctx, "/positive")
    assert "No positive observation" in replies[-1]
    asyncio.run(bot.on_text(update("skip"), ctx))
    assert not sheet.note_writes and ctx.chat_data == {}


def test_note_commands_leave_a_log_in_progress_alone():
    ctx, sheet, _, replies, update = make()
    asyncio.run(bot.cmd_log(update("/log"), ctx))
    run_cmd("positive", update, ctx, "/positive")
    assert "Finish /log" in replies[-1] and ctx.chat_data["step"] == "sleep"
    run_cmd("positive", update, ctx, "/positive good day")
    assert sheet.note_writes[0][2] == "good day" and ctx.chat_data["step"] == "sleep"


def test_unanswered_note_command_does_not_block_morning_question():
    ctx, _, fbot, _, update = make()
    run_cmd("remark", update, ctx, "/remark")
    asyncio.run(bot.morning(ctx))
    assert fbot.sent == [bot.Q_SLEEP] and ctx.chat_data["step"] == "sleep"


def test_newer_inline_note_drops_an_unanswered_one():
    ctx, sheet, _, _, update = make()
    run_cmd("remark", update, ctx, "/remark")
    run_cmd("positive", update, ctx, "/positive good day")
    assert ctx.chat_data == {} and len(sheet.note_writes) == 1


def test_strangers_cannot_use_note_commands():
    ctx, sheet, _, replies, update = make(chat_id=999)
    run_cmd("remark", update, ctx, "/remark hello")
    assert not sheet.note_writes and not replies


def test_only_observations_skip_the_entry_write():
    ctx, sheet, _, replies, update = make()
    asyncio.run(bot.morning(ctx))
    for text in ("skip", "skip", "skip", "skip", "good mood", "skip", "skip"):
        asyncio.run(bot.on_text(update(text), ctx))
    assert not sheet.writes
    assert [w[1:] for w in sheet.note_writes] == [("positive", "good mood")]
    assert "Positive observation saved." in replies[-1]


def test_unfinished_log_from_yesterday_keeps_answers_and_today_starts_over():
    ctx, sheet, fbot, _, update = make()
    ctx.chat_data.update(step="negative", day="2026-12-08", sleep="23:00", wake="07:00",
                         positive="calm", negative=None)
    asyncio.run(bot.morning(ctx))
    assert sheet.writes == [(date(2026, 12, 8), "23:00", "07:00", None)]
    assert sheet.note_writes == [(date(2026, 12, 8), "positive", "calm")]
    assert "weren't finished" in fbot.sent[0] and "Saved 8/12" in fbot.sent[0]
    assert fbot.sent[-1] == bot.Q_SLEEP
    assert ctx.chat_data["step"] == "sleep" and ctx.chat_data["day"] != "2026-12-08"
    assert ctx.chat_data["sleep"] is None and ctx.chat_data["positive"] is None


def test_unfinished_log_with_no_answers_is_dropped_quietly():
    ctx, sheet, fbot, _, _ = make()
    ctx.chat_data.update(step="sleep", day="2026-12-08", sleep=None, wake=None)
    asyncio.run(bot.morning(ctx))
    assert fbot.sent == [bot.Q_SLEEP] and not sheet.writes and not sheet.note_writes


def test_unfinished_log_is_saved_even_when_today_is_logged():
    ctx, sheet, fbot, _, _ = make()
    sheet.is_logged = True
    ctx.chat_data.update(step="wake", day="2026-12-08", sleep="23:00")
    asyncio.run(bot.morning(ctx))
    assert sheet.writes == [(date(2026, 12, 8), "23:00", None, None)]
    assert len(fbot.sent) == 1 and "Saved 8/12" in fbot.sent[0] and ctx.chat_data == {}


def test_unfinished_log_save_failure_is_reported_and_today_still_asked():
    ctx, sheet, fbot, _, _ = make()
    def boom(*a):
        raise RuntimeError("network")
    sheet.write_entry = boom
    ctx.chat_data.update(step="wake", day="2026-12-08", sleep="23:00")
    asyncio.run(bot.morning(ctx))
    assert "Couldn't save" in fbot.sent[0] and fbot.sent[-1] == bot.Q_SLEEP
