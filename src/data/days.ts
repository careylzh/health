/** One record per calendar day for the day-by-day picture and the sleep calendar (decision 0011). */
import { appetiteState, BODY, MOOD_DOWN, MOOD_UP, type AppetiteState, type TagKey } from "./keywords";
import type { Flag } from "./flags";
import { addDays, isoOf, lithiumOn, parseMeds, type LiRun, type LiState } from "./meds";
import { isLogged, totalHours, type Night } from "./parse";
import { spanHours } from "./time";

/** Minutes after 15:00, so one night never wraps: 22:00 → 420, 06:00 → 900. */
export const DAY_START = 15 * 60;
export const sinceStart = (clock: number) => (clock - DAY_START + 1440) % 1440;

export interface Block { from: number; to: number; extra: boolean }

export interface Day {
  iso: string;
  /** Total hours, `null` = not logged. */
  hours: number | null;
  /** Sleep blocks; empty when no clock times were logged (even if a duration was). */
  blocks: Block[];
  moodUp: boolean;
  moodDown: TagKey[];
  appetite: AppetiteState | null;
  body: TagKey[];
  flag: "severe" | "nosleep" | null;
  li: LiState | null;
  mirtMg: number | null;
}

export function sleepBlocks(n: Night): Block[] {
  if (!isLogged(n) || n.sleepTime === null || n.wakeTime === null || n.sleepTime === n.wakeTime) return [];
  const from = sinceStart(n.sleepTime);
  return [
    { from, to: from + spanHours(n.sleepTime, n.wakeTime) * 60, extra: false },
    ...n.segments.map((s) => ({ from: sinceStart(s.start), to: sinceStart(s.start) + s.end - s.start, extra: true })),
  ];
}

/** The `count` days ending today, oldest first; days without a row are there, but empty. */
export function buildDays(nights: Night[], flags: Map<string, Flag[]>, runs: LiRun[], count: number, today: Date): Day[] {
  const byIso = new Map(nights.map((n) => [n.iso, n]));
  const end = isoOf(today);
  return Array.from({ length: count }, (_, i) => {
    const iso = addDays(end, i - count + 1);
    const n = byIso.get(iso);
    const tags = n?.tags ?? [];
    const f = flags.get(iso) ?? [];
    return {
      iso,
      hours: n && isLogged(n) ? totalHours(n) : null,
      blocks: n ? sleepBlocks(n) : [],
      moodUp: MOOD_UP.some((k) => tags.includes(k)),
      moodDown: MOOD_DOWN.filter((k) => tags.includes(k)),
      appetite: appetiteState(tags),
      body: BODY.filter((k) => tags.includes(k)),
      flag: f.includes("severe") ? "severe" : f.includes("nosleep") ? "nosleep" : null,
      li: lithiumOn(runs, iso),
      mirtMg: n ? parseMeds(n.pharm).mirtMg : null,
    };
  });
}

/** More than 16 h in one night is more likely a mistyped time than sleep. It is marked "?", never changed. */
export const isSuspect = (d: Day) => d.hours !== null && d.hours > 16;

/** Clock axis covering every block: whole 3-hour steps, never shorter than 21:00–09:00. It stops at
 *  15:00, and suspect nights don't stretch it, so one typo can't squash every other night. */
export function clockAxis(days: Day[]): { from: number; to: number; ticks: number[] } {
  const STEP = 180;
  const all = days.filter((d) => !isSuspect(d)).flatMap((d) => d.blocks);
  const from = Math.floor(Math.min(sinceStart(21 * 60), ...all.map((b) => b.from)) / STEP) * STEP;
  const to = Math.min(1440, Math.ceil(Math.max(sinceStart(9 * 60), ...all.map((b) => b.to), ...days.filter(isSuspect).flatMap((d) => d.blocks.map((b) => b.from + STEP))) / STEP) * STEP);
  return { from, to, ticks: Array.from({ length: (to - from) / STEP + 1 }, (_, i) => from + i * STEP) };
}

/** Calendar shade, 0 (under 4 h) to 3 (8 h or more). */
export const hoursLevel = (h: number) => (h < 4 ? 0 : h < 6 ? 1 : h < 8 ? 2 : 3);
