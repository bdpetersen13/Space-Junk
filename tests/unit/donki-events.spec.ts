import { expect, test } from "@playwright/test";
import { parseCmes } from "@/lib/sources/donki/cme";
import { parseDonkiFlares } from "@/lib/sources/donki/flr";
import { cmeEvent, flareEvent } from "../fixtures/donki/events";

test("prefers the most-accurate CME analysis and retains the latest submitted fallback", () => {
  const entry = cmeEvent();
  const result = parseCmes([entry]);
  expect(result?.[0]?.analysis).toEqual({ speed: 750, halfAngle: 24, type: "C" });
  expect(JSON.stringify(result)).not.toContain("enlilList");
  expect(JSON.stringify(result)).not.toContain("test value");
  const alternate = {
    ...entry,
    cmeAnalyses: [...entry.cmeAnalyses].reverse().map((analysis) => ({ ...analysis, isMostAccurate: false })),
  };
  expect(parseCmes([alternate])?.[0]?.analysis).toEqual({ speed: 1_400, halfAngle: 55, type: "O" });
  expect(parseCmes([{ ...entry, cmeAnalyses: null }])?.[0]?.analysis).toBeNull();
  expect(parseCmes([{ ...entry, cmeAnalyses: [false] }])).toBeNull();
  expect(parseCmes([])).toEqual([]);
});

test("keeps DONKI flare region and link and normalizes the class", () => {
  const entry = flareEvent();
  expect(parseDonkiFlares([entry])).toMatchObject([{
    maxClass: "M1.4", maxAt: Date.parse(entry.peakTime), location: "S12E90", link: entry.link,
  }]);
  expect(parseDonkiFlares([{ ...entry, link: "javascript:alert(1)" }])?.[0].link).toBeNull();
  expect(parseDonkiFlares([{}])).toBeNull();
  expect(parseDonkiFlares([])).toEqual([]);
});
