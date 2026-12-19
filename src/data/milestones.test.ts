// SYNTHETIC dates and notes only (AGENTS.md).
import { describe, expect, it } from "vitest";
import { cellDate, findMilestones, loadMilestones, RULES } from "./milestones";

const y2026 = [
  "Dates,Pharmacology last night,remarks",
  '1/2,"left for TCM",x',
  '1/3 - 9/3,"Final titration of Mirtazapine from 2mg to 0mg ",',
  '2/4,"Started some TCM x2",',
  '5/5,"resumed Li 200mg",',
  '6/5,"resumed Li 400mg ",',
  '7/5,"started new TCM",',
  '8/6,"Mirt 1mg, stopped TCM ",',
].join("\n");

describe("cellDate", () => {
  it("reads a date, a dated year and the end of a range", () => {
    expect(cellDate("9/2", 2026)).toBe("2026-02-09");
    expect(cellDate("9/2/25", 2026)).toBe("2025-02-09");
    expect(cellDate("3/2 - 9/2", 2026)).toBe("2026-02-09");
    expect(cellDate("3/2–9/2/2025", 2026)).toBe("2025-02-09");
    expect(cellDate("7.5mg", 2026)).toBeNull();
    expect(cellDate("40/13", 2026)).toBeNull();
  });
});

describe("findMilestones", () => {
  const got = Object.fromEntries(findMilestones({
    y2026,
    amisulpride: ',Date,Changes\n"Taper: from 100mg to 50mg",3/3/24,100mg to 50mg. Other change\n,4/4/24,50mg to 0 mg',
    mirtazapine: "Date,Changes\n1/1/25,Mirtazapine 1mg\n2/2/25,Initiate re-trial of Mirtazapine",
  }).map((m) => [m.key, m]));

  it("takes the first matching row, not a mere mention", () => {
    expect(got.amisulprideTaper.iso).toBe("2024-03-03");
    expect(got.mirtazapineTaper.iso).toBe("2025-02-02");
    expect(got.mirtazapineStop.iso).toBe("2026-03-09");
    expect(got.lithiumBack).toMatchObject({ iso: "2026-05-06", until: null });
  });

  it("closes a span when the sheet says it stopped", () => {
    expect(got.tcm).toMatchObject({ iso: "2026-04-02", until: "2026-06-08" });
  });

  it("leaves a missing row without a date instead of guessing", () => {
    expect(findMilestones({}).map((m) => m.iso)).toEqual(RULES.map(() => null));
  });
});

it("a tab that fails to load does not break the others", async () => {
  const ms = await loadMilestones((u) => (u.endsWith("483177940") ? Promise.resolve(y2026) : Promise.reject(new Error("x"))));
  expect(ms.filter((m) => m.iso).map((m) => m.key)).toEqual(["mirtazapineStop", "tcm", "lithiumBack"]);
});
