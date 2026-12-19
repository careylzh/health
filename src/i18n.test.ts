import { describe, expect, it } from "vitest";
import { formatSpan, STRINGS, type Lang } from "./i18n";

const leaves = (o: object, at = ""): [string, unknown][] =>
  Object.entries(o).flatMap(([k, v]) => (v && typeof v === "object" ? leaves(v, `${at}${k}.`) : [[at + k, v] as [string, unknown]]));

describe("i18n", () => {
  it("zh has every key en has", () => {
    const keys = (l: Lang) => leaves(STRINGS[l]).map(([k]) => k).sort();
    expect(keys("zh")).toEqual(keys("en"));
  });

  it("a span writes a shared year once", () => {
    expect(formatSpan("2026-02-09", "2026-03-12", "en")).toBe("9 Feb – 12 Mar 2026");
    expect(formatSpan("2026-02-09", "2026-03-12", "zh")).toBe("2026年2月9日 – 3月12日");
    expect(formatSpan("2025-12-09", "2026-01-12", "en")).toBe("9 Dec 2025 – 12 Jan 2026");
  });

  it("labels stay short: the page is pictures, not sentences (decision 0011)", () => {
    for (const [k, v] of leaves(STRINGS.en)) if (typeof v === "string") expect(v.split(/\s+/).length, k).toBeLessThanOrEqual(5);
    for (const [k, v] of leaves(STRINGS.zh)) if (typeof v === "string") expect([...v].length, k).toBeLessThanOrEqual(12);
  });
});
