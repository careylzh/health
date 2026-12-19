// SYNTHETIC rows only (AGENTS.md).
import { describe, expect, it } from "vitest";
import { loadFlags, parseFlags } from "./flags";
import { HEADER, TAB_2026 } from "./fixtures";

const FLAGS_CSV = [
  '"Date","Flag","Note","Written by the Sleep Log bot"',
  '"2026-11-01","green","Started supplement X",""',
  '"2026-11-03","nosleep","",""',
  '"2026-11-03","green","",""',
  '"2026-11-05","severe","",""',
  '"bad","green","",""',
  '"2026-11-06","purple","",""',
].join("\n");

describe("parseFlags", () => {
  it("reads date + flag rows, most serious first, and skips anything else", () => {
    const f = parseFlags(FLAGS_CSV);
    expect([...f.byDay]).toEqual([
      ["2026-11-01", ["green"]],
      ["2026-11-03", ["nosleep", "green"]],
      ["2026-11-05", ["severe"]],
    ]);
    expect([...f.notes]).toEqual([["2026-11-01", "Started supplement X"]]);
  });

  it("reads the old 3-column tab, where green was called good", () => {
    const f = parseFlags('"Date","Flag","Written by"\n"2026-11-01","good",""');
    expect(f.byDay.get("2026-11-01")).toEqual(["green"]);
    expect(f.notes.size).toBe(0);
  });

  it("treats gviz's first-tab fallback (no flags tab yet) as no flags", () => {
    expect(parseFlags(TAB_2026).byDay.size).toBe(0);
    expect(parseFlags(HEADER).byDay.size).toBe(0);
    expect(parseFlags("").byDay.size).toBe(0);
  });

  it("a failed fetch is no flags, not an error", async () => {
    const f = await loadFlags(async () => { throw new Error("offline"); });
    expect(f.byDay.size).toBe(0);
  });
});
