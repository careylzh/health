// SYNTHETIC data only (AGENTS.md).
import { describe, expect, it } from "vitest";
import { buildDays, clockAxis, hoursLevel, isSuspect, sleepBlocks } from "./days";
import { TAB_2026 } from "./fixtures";
import type { Flag } from "./flags";
import { lithiumRuns } from "./meds";
import { parseSheet } from "./parse";

const all = parseSheet(TAB_2026, 2026);
const today = new Date(2026, 9, 28);
const flags = new Map<string, Flag[]>([["2026-10-26", ["green"]], ["2026-10-27", ["nosleep", "severe"]]]);
const days = buildDays(all, flags, lithiumRuns(all, today), 14, today);
const day = (iso: string) => days.find((d) => d.iso === iso)!;

describe("buildDays", () => {
  it("has every calendar day, oldest first, ending today", () => {
    expect(days).toHaveLength(14);
    expect(days[0].iso).toBe("2026-10-15");
    expect(days[13]).toMatchObject({ iso: "2026-10-28", hours: null, blocks: [], flag: null });
  });

  it("places main sleep and back-to-sleep on one clock", () => {
    expect(day("2026-10-26").blocks).toEqual([
      { from: 540, to: 900, extra: false }, // 00:00–06:00
      { from: 930, to: 990, extra: true }, // 06:30–07:30
      { from: 1020, to: 1140, extra: true }, // 08:00–10:00
    ]);
    expect(day("2026-10-26").hours).toBe(9);
  });

  it("keeps not-logged nights empty, not zero", () => {
    expect(day("2026-10-22").hours).toBeNull();
  });

  it("carries mood, body and the worse red flag; green is not drawn", () => {
    expect(day("2026-10-18")).toMatchObject({ moodDown: ["lowMood"], body: ["headache"] });
    expect(day("2026-10-27").flag).toBe("severe");
    expect(day("2026-10-26").flag).toBeNull();
  });
});

it("a duration with no clock times has hours but no block", () => {
  expect(sleepBlocks({ ...all.find((n) => n.iso === "2026-10-26")!, sleepTime: null })).toEqual([]);
});

it("clock axis is at least 21:00–09:00 and grows in 3-hour steps", () => {
  expect(clockAxis([])).toEqual({ from: 360, to: 1080, ticks: [360, 540, 720, 900, 1080] });
  expect(clockAxis(days).to).toBe(1260); // 10:00 wake → 12:00
});

it("a mistyped 21 h night is flagged and does not stretch the axis past 15:00", () => {
  const typo = { ...days[0], hours: 21.5, blocks: [{ from: 1260, to: 2550, extra: false }] };
  expect(isSuspect(typo)).toBe(true);
  expect(isSuspect({ ...typo, hours: 12.5 })).toBe(false);
  expect(clockAxis([typo]).to).toBe(1440);
});

it("hours shade", () => expect([0, 3.9, 4, 6, 7.9, 8, 11].map(hoursLevel)).toEqual([0, 0, 1, 2, 2, 3, 3]));
