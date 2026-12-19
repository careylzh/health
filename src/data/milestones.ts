/**
 * Medication milestones (decision 0011): a hand-picked list of five decisions. Only the RULES live
 * here. Every date is read live from the sheet, so no health dates sit in this public repo and a
 * milestone whose row can't be found shows as "date needed", never as a guess.
 *
 * These rows are read through the sheet's CSV export, not gviz: gviz blanks date cells that hold
 * a range ("1/7 - 9/7"), and tapers are logged as ranges.
 */
import { parseCsv } from "./csv";
import { isoDate } from "./parse";
import { SHEET_ID } from "./sheet";

export type MilestoneKey = "amisulprideTaper" | "mirtazapineTaper" | "mirtazapineStop" | "tcm" | "lithiumBack";

/** History tabs, by sheet id (a tab's id never changes, even if it is renamed). `year` is for
 *  cells that leave the year out. The one place a year is fixed outside tests: these are past. */
const TABS = {
  amisulpride: { gid: 172022516, year: 2024 },
  mirtazapine: { gid: 402071254, year: 2025 },
  y2026: { gid: 483177940, year: 2026 },
} as const;

interface Rule {
  key: MilestoneKey;
  tab: keyof typeof TABS;
  /** The first row with a cell matching this is the milestone. */
  match: RegExp;
  /** A later row that closes it, if any (drawn as a span). */
  until?: RegExp;
}

export const RULES: readonly Rule[] = [
  { key: "amisulprideTaper", tab: "amisulpride", match: /^\s*100\s*mg to 50\s*mg\b/i },
  { key: "mirtazapineTaper", tab: "mirtazapine", match: /\binitiate\b.*\bmirtazapine\b/i },
  { key: "mirtazapineStop", tab: "y2026", match: /\bfinal titration of mirtazapine\b.*\bto 0\s*mg/i },
  { key: "tcm", tab: "y2026", match: /^\s*started\b.*\btcm\b/i, until: /\bstopped tcm\b/i },
  { key: "lithiumBack", tab: "y2026", match: /^\s*resumed li(?:thium)?\s*400\s*mg/i },
];

export interface Milestone {
  key: MilestoneKey;
  /** `null` = the row was not found or has no date. */
  iso: string | null;
  /** Last day, when the sheet says it ended. */
  until: string | null;
}

/** Last day named by a date cell: "9/2", "9/2/26" or a range such as "3/2 - 9/2". */
export function cellDate(cell: string, year: number): string | null {
  const m = cell.trim().match(/^(?:\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\s*[-–]\s*)?(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?$/);
  if (!m) return null;
  const day = +m[1], month = +m[2];
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return isoDate(m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : year, month, day);
}

const rowDate = (row: string[], year: number) => {
  for (const c of row) { const d = cellDate(c, year); if (d) return d; }
  return null;
};

export function findMilestones(tabs: Partial<Record<keyof typeof TABS, string>>): Milestone[] {
  return RULES.map(({ key, tab, match, until }) => {
    const rows = parseCsv(tabs[tab] ?? "");
    const at = rows.findIndex((r) => r.some((c) => match.test(c.replace(/\s+/g, " "))));
    const year = TABS[tab].year;
    const end = until && at >= 0 ? rows.slice(at + 1).find((r) => r.some((c) => until.test(c))) : undefined;
    return { key, iso: at >= 0 ? rowDate(rows[at], year) : null, until: end ? rowDate(end, year) : null };
  });
}

export const exportUrl = (gid: number) =>
  `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=${gid}`;

/** Never throws: a tab that can't be fetched leaves its milestones without dates. */
export async function loadMilestones(fetchText: (url: string) => Promise<string>): Promise<Milestone[]> {
  const names = Object.keys(TABS) as (keyof typeof TABS)[];
  const csv = await Promise.all(names.map((n) => fetchText(exportUrl(TABS[n].gid)).catch(() => "")));
  return findMilestones(Object.fromEntries(names.map((n, i) => [n, csv[i]])));
}
