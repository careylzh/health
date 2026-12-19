// SYNTHETIC text only (AGENTS.md).
import { describe, expect, it } from "vitest";
import { effectRows, splitEffects } from "./effects";
import { parseSheet } from "./parse";

describe("splitEffects", () => {
  it.each([
    ["deeper sleep, less worry", ["deeper sleep", "less worry"]],
    ["- deeper sleep\n- less  worry.", ["deeper sleep", "less worry"]],
    ["warm hands (herb A, herb B); calm", ["warm hands (herb A, herb B)", "calm"]],
    ["calm / warm hands", ["calm", "warm hands"]],
    ["睡得更深，少焦虑", ["睡得更深", "少焦虑"]],
    [" , ", []],
  ])("%s", (text, want) => expect(splitEffects(text)).toEqual(want));
});

describe("effectRows, from the sheet", () => {
  const csv = [
    "Dates,Pharmacology last night,What you’re testing for,Intended side effects (TCM/allopathic),Meds-to-Symptom Mapping,Positive Observations,remarks",
    '1/5,,x,"Deeper sleep, calm",headache,,',
    "2/5,,x,,,calm,",
    "3/5,,x,deeper sleep,,,",
    "3/5,,x,warm hands,,,",
    "9/5,,x,out of range,,,",
  ].join("\n");
  const nights = parseSheet(csv, 2026);

  it("groups by effect, merges duplicate dates, leaves blank days out", () => {
    expect(effectRows(nights, ["2026-05-01", "2026-05-02", "2026-05-03"])).toEqual([
      { name: "Deeper sleep", days: ["2026-05-01", "2026-05-03"] },
      { name: "calm", days: ["2026-05-01"] },
      { name: "warm hands", days: ["2026-05-03"] },
    ]);
  });

  it("an intended effect is never counted as something that was felt", () => {
    expect(nights.find((n) => n.iso === "2026-05-01")!.tags).toEqual([]);
  });

  it("a sheet without the column has no rows", () => {
    expect(effectRows(parseSheet("Dates,remarks\n1/5,x", 2026), ["2026-05-01"])).toEqual([]);
  });
});
