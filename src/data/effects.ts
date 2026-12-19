/** Intended side effects (decision 0012): free text → one row per effect, with the days it was noted. */
import type { Night } from "./parse";

/** Effects are separated by commas, semicolons, new lines or " / ", but not inside brackets. */
export function splitEffects(text: string): string[] {
  return text
    .split(/(?:[,;\n，；、]|\s\/\s)(?![^()（）\n]*[)）])/)
    .map((s) => s.replace(/\s+/g, " ").replace(/^[\s\-•*]+|[\s.。]+$/g, ""))
    .filter(Boolean);
}

export interface EffectRow { name: string; days: string[] }

/** Rows for the days shown, earliest first. Only days with a written entry count: a blank day is
 *  "not noted" and is never filled in. Spelling is kept; capitals don't make a new row. */
export function effectRows(nights: Night[], shown: string[]): EffectRow[] {
  const inRange = new Set(shown);
  const rows = new Map<string, EffectRow>();
  for (const n of [...nights].sort((a, b) => a.iso.localeCompare(b.iso))) {
    if (!inRange.has(n.iso)) continue;
    for (const name of splitEffects(n.intended)) {
      const key = name.toLowerCase();
      const row = rows.get(key) ?? { name, days: [] };
      if (!row.days.includes(n.iso)) row.days.push(n.iso);
      rows.set(key, row);
    }
  }
  return [...rows.values()];
}
