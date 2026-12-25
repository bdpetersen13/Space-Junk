import { expect, test } from "@playwright/test";
import { placeLabels } from "@/app/panels/neo-ruler/label-layout";
import {
  estimateDiameterRangeMeters,
  joinCadPha,
  parseApophisCad,
  parseCadPhaDesignations,
  parseCadResponse,
  parseCadTdb,
} from "@/lib/sources/jpl/cad";
import { parseFireballResponse } from "@/lib/sources/jpl/fireball";
import { isValidSbdbDesignation, parseSbdbResponse } from "@/lib/sources/jpl/sbdb";
import { parseScoutSummary } from "@/lib/sources/jpl/scout";
import {
  buildSentrySummarySentence,
  formatImpactOdds,
  isSentryObservationStale,
  parseSentrySummary,
} from "@/lib/sources/jpl/sentry";
import {
  cad60dFixture,
  cadApophisFixture,
  cadEmptyFixture,
  cadFields,
  cadPha60dFixture,
  fireballFixture,
  makeReorderedCadFixture,
  sbdb2026YpFixture,
  sbdbApophisFixture,
  scoutFixture,
  sentryFixture,
} from "../fixtures/jpl/example";

test.describe("JPL CAD parser", () => {
  test("treats count: 0 with no fields or data as a valid empty response", () => {
    const result = parseCadResponse(cadEmptyFixture);
    expect(result).toEqual({ ok: true, data: [] });
  });

  test("rejects count > 0 when fields or data are missing", () => {
    const missingFields = parseCadResponse({
      signature: cadEmptyFixture.signature,
      count: 2,
    });
    expect(missingFields).toMatchObject({ status: "error", kind: "schema" });
  });

  test("reads columns by name even when fields are reordered (AC-NEO-02)", () => {
    const normal = parseCadResponse(cad60dFixture);
    const reordered = parseCadResponse(makeReorderedCadFixture());
    expect(normal).toEqual(reordered);
    if ("status" in reordered) throw new Error("expected ok");
    expect(reordered.data[0]?.des).toBe("2026 YP");
    expect(reordered.data[0]?.fullname).toBe("(2026 YP)");
    expect(reordered.data[0]?.distLd).toBeCloseTo(1.4126, 3);
    expect(reordered.data[0]?.distKm).toBeCloseTo(543_016.3, 0);
  });

  test("converts TDB to approximate UTC by subtracting 69.184 s (AC-NEO-03)", () => {
    const parsed = parseCadTdb("2026-Dec-27 10:02");
    expect(parsed).toBeDefined();
    expect(parsed!.tdbMs - parsed!.approxUtcMs).toBe(69_184);
    expect(new Date(parsed!.approxUtcMinuteMs).toISOString()).toBe("2026-12-27T10:01:00.000Z");

    const apophisTime = parseCadTdb("2029-Apr-13 21:46");
    expect(new Date(apophisTime!.approxUtcMinuteMs).toISOString()).toBe("2029-04-13T21:45:00.000Z");
  });

  test("computes H-based size range when diameter is null and prefers measured diameter when present", () => {
    const range = estimateDiameterRangeMeters(29.405);
    expect(range.minMeters).toBeCloseTo(3.5, 1);
    expect(range.maxMeters).toBeCloseTo(7.8, 1);

    const parsed = parseCadResponse(cad60dFixture);
    if ("status" in parsed) throw new Error("expected ok");
    expect(parsed.data[0]?.size.kind).toBe("estimated");
    expect(parsed.data[1]?.wideUncertainty).toBe(true);
    expect(parsed.data[2]?.size).toEqual({
      kind: "measured",
      meters: 185,
      sigmaMeters: 12,
    });
  });

  test("joins PHA flags from the pha=true set and preserves rows when PHA fails (AC-NEO-07)", () => {
    const cad = parseCadResponse(cad60dFixture);
    const pha = parseCadPhaDesignations(cadPha60dFixture);
    if ("status" in cad || "status" in pha) throw new Error("expected ok");

    const joined = joinCadPha(cad.data, pha.data);
    expect(joined.phaAvailable).toBe(true);
    expect(joined.approaches.map((row) => [row.des, row.pha])).toEqual([
      ["2026 YP", false],
      ["2026 XP5", false],
      ["2020 OP3", true],
    ]);

    const degraded = joinCadPha(cad.data, null);
    expect(degraded.phaAvailable).toBe(false);
    expect(degraded.approaches.every((row) => row.pha === null)).toBe(true);
  });

  test("drops up to 10% bad rows and returns schema error above 10%", () => {
    const goodRow = cad60dFixture.data[0]!;
    const badRow = [...goodRow];
    badRow[cadFields.indexOf("dist")] = "not-a-number";

    const oneOfEleven = parseCadResponse({
      signature: cad60dFixture.signature,
      count: 11,
      fields: [...cadFields],
      data: [...Array.from({ length: 10 }, () => goodRow), badRow],
    });
    expect("ok" in oneOfEleven && oneOfEleven.data.length).toBe(10);

    const twoOfTen = parseCadResponse({
      signature: cad60dFixture.signature,
      count: 10,
      fields: [...cadFields],
      data: [...Array.from({ length: 8 }, () => goodRow), badRow, badRow],
    });
    expect(twoOfTen).toMatchObject({ status: "error", kind: "schema" });
  });

  test("logs a warning on signature version mismatch and continues if required columns exist", () => {
    const originalWarn = console.warn;
    const warnings: string[] = [];
    console.warn = (message: unknown) => {
      warnings.push(String(message));
    };
    try {
      const result = parseApophisCad({
        ...cadApophisFixture,
        signature: { ...cadApophisFixture.signature, version: "1.9" },
      });
      expect(warnings.length).toBe(1);
      expect("ok" in result && result.data.des).toBe("99942");
    } finally {
      console.warn = originalWarn;
    }
  });
});

test.describe("JPL Sentry, Scout, Fireball, and SBDB parsers", () => {
  test("reduces Sentry to top 10 sorted by ps_cum, preserves null ts_max (AC-NEO-04), and formats 1-in-N odds", () => {
    const parsed = parseSentrySummary(sentryFixture);
    if ("status" in parsed) throw new Error("expected ok");
    expect(parsed.data.count).toBe(2280);
    expect(parsed.data.rows.map((row) => row.des)).toEqual(["29075", "101955", "1979 XB"]);
    expect(parsed.data.rows[0]?.tsMax).toBeNull();
    expect(parsed.data.rows[1]?.tsMax).toBeNull();
    expect(parsed.data.rows[2]?.tsMax).toBe(0);

    expect(formatImpactOdds(0.000172)).toBe("1 in 5,800");
    expect(isSentryObservationStale("1979-12-15", Date.UTC(2026, 11, 20))).toBe(true);
    expect(isSentryObservationStale("2024-11-04", Date.UTC(2026, 11, 20))).toBe(false);

    expect(buildSentrySummarySentence(parsed.data)).toBe(
      "Highest cumulative Palermo value right now: −0.99 (29075 (1950 DA), possible impact year 2880). None above 0.",
    );
  });

  test("coerces mixed string/number Scout fields and sorts by neoScore descending (AC-NEO-05)", () => {
    const parsed = parseScoutSummary(scoutFixture);
    if ("status" in parsed) throw new Error("expected ok");
    expect(parsed.data.count).toBe(3);
    expect(parsed.data.lastRun).toBe("2026-12-20 04:12");
    expect(parsed.data.objects.map((obj) => [obj.objectName, obj.neoScore])).toEqual([
      ["A11LaYG", 98],
      ["P22mK9x", 64],
      ["C09zLow", 22],
    ]);
  });

  test("computes signed fireball coordinates and preserves unlocated records with null lat/lon (AC-NEO-06)", () => {
    const parsed = parseFireballResponse(fireballFixture);
    if ("status" in parsed) throw new Error("expected ok");
    expect(parsed.data[0]?.lat).toBeCloseTo(-41.8, 4);
    expect(parsed.data[0]?.lon).toBeCloseTo(-173.1, 4);
    expect(parsed.data[0]?.locationLabel).toBe("41.8° S, 173.1° W");
    expect(parsed.data[1]?.lat).toBeNull();
    expect(parsed.data[1]?.lon).toBeNull();
    expect(parsed.data[1]?.velKmS).toBeNull();
  });

  test("parses SBDB object details, physical parameters, and designation allowlist", () => {
    expect(isValidSbdbDesignation("2026 YP")).toBe(true);
    expect(isValidSbdbDesignation("99942")).toBe(true);
    expect(isValidSbdbDesignation("../bad")).toBe(false);
    expect(isValidSbdbDesignation("2026-YP")).toBe(false);
    expect(isValidSbdbDesignation("A".repeat(41))).toBe(false);

    const yp = parseSbdbResponse(sbdb2026YpFixture);
    if ("status" in yp || !yp.data.found) throw new Error("expected found");
    expect(yp.data.record.orbitClassName).toBe("Apollo");
    expect(yp.data.record.pha).toBe(false);
    expect(yp.data.record.h).toEqual({ value: 29.405, sigma: 0.44, units: null });
    expect(yp.data.record.diameterKm).toBeNull();

    const apophis = parseSbdbResponse(sbdbApophisFixture);
    if ("status" in apophis || !apophis.data.found) throw new Error("expected found");
    expect(apophis.data.record.diameterKm).toEqual({ value: 0.34, sigma: 0.04, units: "km" });
  });
});

test("ruler labels never overlap, stay inside the track, and favor the nearest approaches", () => {
  const crowded = Array.from({ length: 24 }, (_, index) => ({ x: 860 + index * 11, width: 118 }));
  const placed = placeLabels(crowded, -24, 1_236);
  expect(placed[0]).not.toBeNull();
  const shown = placed.flatMap((label) => label ? [{ ...label, right: label.left + 118 }] : []);
  expect(shown.length).toBeGreaterThanOrEqual(10);
  for (const [index, label] of shown.entries()) {
    expect(label.left).toBeGreaterThanOrEqual(-24);
    expect(label.right).toBeLessThanOrEqual(1_236);
    for (const other of shown.slice(index + 1)) {
      if (other.lane === label.lane) expect(label.right <= other.left || other.right <= label.left).toBe(true);
    }
  }
  expect(placeLabels([{ x: 10, width: 300 }], 0, 200)).toEqual([null]);
});
