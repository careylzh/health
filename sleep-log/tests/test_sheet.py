"""Sheet note writes against a fake worksheet. Synthetic rows only; no network or credentials."""
from datetime import date

import pytest

from sleep_log.sheet import Sheet

HEADER = ["Dates", "Pharm", "Positive Observations", "Negative observations ", "Duration",
          "Sleep time", "Wake time", "reasons", "remarks"]
NEW_HEADER = HEADER[:2] + ["What you’re testing for", "Meds-to-Symptom Mapping"] + HEADER[2:]
DAY = date(2026, 3, 2)


class FakeWorksheet:
    def __init__(self, rows):
        self.rows = rows
        self.cells = []  # (a1, value, mode), in write order

    def get_all_values(self):
        return self.rows

    def update_cell(self, row, col, value):
        self.cells.append(((row, col), value, None))

    def update(self, range_name, values, value_input_option):
        self.cells.append((range_name, values[0][0], value_input_option))


def sheet_with(rows):
    ws = FakeWorksheet(rows)
    sheet = Sheet.__new__(Sheet)
    sheet._tab = lambda year, fallback: ws
    return sheet, ws


def rows_with_day():
    # Short row on purpose: the API can omit trailing empty cells.
    return [HEADER, ["1/3"], ["2/3", "", "good", "", "", "", "", "", "old remark"]]


def test_remark_adds_a_new_line_in_i_as_raw_text():
    sheet, ws = sheet_with(rows_with_day())
    sheet.write_note(DAY, "remark", " =new ")
    assert ws.cells == [("I3", "old remark\n=new", "RAW")]


def test_positive_adds_below_existing_text_in_c():
    sheet, ws = sheet_with(rows_with_day())
    sheet.write_note(DAY, "positive", "calm")
    assert ws.cells == [("C3", "good\ncalm", "RAW")]


def test_negative_writes_d_on_a_short_row():
    sheet, ws = sheet_with([HEADER, ["2/3"]])
    sheet.write_note(DAY, "negative", "tired")
    assert ws.cells == [("D2", "tired", "RAW")]


def test_missing_date_is_added_first():
    sheet, ws = sheet_with([HEADER, ["1/3"]])
    sheet.write_note(DAY, "positive", "calm")
    assert ws.cells == [((3, 1), "2/3", None), ("C3", "calm", "RAW")]


def test_wrong_header_refuses_to_write():
    sheet, ws = sheet_with([["Dates", "", "Something else"], ["2/3"]])
    with pytest.raises(RuntimeError, match="positive"):
        sheet.write_note(DAY, "positive", "calm")
    assert ws.cells == []


def test_read_note():
    sheet, _ = sheet_with(rows_with_day())
    assert sheet.read_note(DAY, "remark") == "old remark"
    assert sheet.read_note(DAY, "negative") == ""
    assert sheet.read_note(date(2026, 3, 9), "remark") == ""


def test_new_layout_writes_every_answer_under_its_own_header():
    sheet, ws = sheet_with([NEW_HEADER, ["2/3", "", "", "", "good", "", "", "", "", "", "old"]])
    assert sheet.write_entry(DAY, "23:00", "07:00", "new") == ("", "", "old")
    for kind in ("testing", "mapping", "positive", "negative"):
        sheet.write_note(DAY, kind, kind)
    assert ws.cells == [
        ("H2", "23:00", "USER_ENTERED"), ("I2", "07:00", "USER_ENTERED"), ("K2", "old\nnew", "RAW"),
        ("C2", "testing", "RAW"), ("D2", "mapping", "RAW"), ("E2", "good\npositive", "RAW"), ("F2", "negative", "RAW"),
    ]


def test_testing_note_refuses_a_tab_without_that_column():
    sheet, ws = sheet_with(rows_with_day())
    with pytest.raises(RuntimeError, match="testing for"):
        sheet.write_note(DAY, "testing", "x")
    assert ws.cells == [] and sheet.read_note(DAY, "testing") == ""
