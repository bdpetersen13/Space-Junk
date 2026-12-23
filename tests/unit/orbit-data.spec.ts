import { gzipSync } from "node:zlib";
import { expect, test } from "@playwright/test";
import { json2satrec, propagate, SatRecError } from "satellite.js";
import { classify } from "@/lib/sources/celestrak/classify";
import { compactColumns, type ElementsResponse } from "@/lib/sources/celestrak/compact";
import { parseGpCsv } from "@/lib/sources/celestrak/gp-csv";
import { parseSocrates } from "@/lib/sources/celestrak/socrates-html";
import { parseSatcatCsv } from "@/lib/sources/celestrak/satcat-csv";
import { elements, epochAge } from "@/lib/sources/orbit/elements";
import { toOmm } from "@/lib/sources/orbit/omm";
import { gpFixture, gpHeader, gpRow } from "../fixtures/celestrak/gp";
import { satcatFixture } from "../fixtures/celestrak/satcat";
import { socratesFixture } from "../fixtures/celestrak/socrates";

const epoch = "2026-12-20T02:03:04.123456";

test("reads six-digit IDs, parses exponent notation, and classifies names in order", () => {
  const result = parseGpCsv(gpFixture(epoch), "stations");
  expect(result.status).toBe("ready");
  if (result.status !== "ready") throw Error(result.detail);
  expect(result.data.rows.map((row) => row[3])).toEqual(["station", "station", "payload", "payload", "rocket-body", "debris"]);
  expect(result.data.rows[2]).toMatchObject({ 0: 101512, 4: `${epoch}Z`, 6: 0.00047984, 11: -0.000000953712 });
  expect(classify("A DEB", "payload", "R/B")).toBe("rocket-body");
});

test("keeps header-only GP, malformed CSV and incorrect columns distinct", () => {
  expect(parseGpCsv(gpHeader, "active")).toEqual({ status: "ready", data: { rows: [], newestEpoch: null, dropped: 0 } });
  expect(parseGpCsv(gpHeader.replace("BSTAR", "NEW_COL"), "active")).toMatchObject({ status: "error", kind: "schema" });
  expect(parseGpCsv(`${gpHeader}\n"broken`, "active")).toMatchObject({ status: "error", kind: "parse" });
});

test("drops at most one percent of malformed element rows", () => {
  const bad = gpRow("INVALID", 101534, epoch, "NaN");
  const good = gpRow("VALID", 101543, epoch);
  const fixture = (valid: number) => [gpHeader, ...Array<string>(valid).fill(good), bad].join("\n");
  expect(parseGpCsv(fixture(99), "active")).toMatchObject({ status: "ready", data: { dropped: 1 } });
  expect(parseGpCsv(fixture(98), "active")).toMatchObject({ status: "error", kind: "schema" });
});

test("derives the orbit dimensions and reports future epochs", () => {
  const result = parseGpCsv(gpFixture(epoch), "stations");
  if (result.status !== "ready") throw Error(result.detail);
  const orbit = elements(result.data.rows[0]);
  expect(Math.abs(orbit.perigeeKm - 413.4)).toBeLessThan(1);
  expect(Math.abs(orbit.apogeeKm - 419.9)).toBeLessThan(1);
  expect(orbit.band).toBe("leo");
  expect(epochAge(Date.parse("2026-12-18T02:03:04Z"), `${epoch}Z`)).toBe("in 2 d");
  const satrec = json2satrec(toOmm(result.data.rows[0]));
  expect(propagate(satrec, new Date(`${epoch}Z`))).not.toBeNull();
  const decayed = json2satrec({ ...toOmm(result.data.rows[0]), MEAN_MOTION: 18 });
  expect(propagate(decayed, new Date(`${epoch}Z`))).toBeNull();
  expect(decayed.error).toBe(SatRecError.Decayed);
});

test("serves approximately 17,000 unique element records under the gzip limit", () => {
  const records = Array.from({ length: 17_000 }, (_, index) => {
    const unique = Math.sin(index) * 1000;
    return gpRow(`STARLINK-${index} (GROUP ${index % 20})`, index + 100000, epoch, (13.5 + (index % 113) / 70).toPrecision(11))
      .replace("27.01,14.55,266.02", [(unique % 360 + 360) % 360, (index * 0.1297) % 360, (index * 0.4231) % 360].join(","));
  });
  const result = parseGpCsv([gpHeader, ...records].join("\n"), "active");
  if (result.status !== "ready") throw Error(result.detail);
  expect(result.data.rows).toHaveLength(17_000);
  const response: ElementsResponse = {
    status: "ready", set: "active", source: "CelesTrak GP", retrievedAt: `${epoch}Z`,
    newestEpoch: result.data.newestEpoch!, count: result.data.rows.length, rows: result.data.rows,
    dropped: 0, columns: compactColumns,
  };
  expect(gzipSync(JSON.stringify(response)).byteLength).toBeLessThanOrEqual(1_500_000);
});

test("parses SOCRATES metadata, excludes formation flyers, and keeps valid empty distinct", () => {
  const result = parseSocrates(socratesFixture());
  expect(result).toMatchObject({
    status: "ready", data: { metadata: { primaries: 16_954, secondaries: 33_071, conjunctions: 171_599 }, pairs: [
      { primary: { id: 59765, name: "STARLINK-11106", status: "+" }, secondary: { id: 57429, status: "-" }, rangeKm: 0.009, relativeSpeedKmS: 14.296, maxProbability: 1.23e-5 },
    ], excluded: 1 },
  });
  expect(parseSocrates(socratesFixture("empty"))).toMatchObject({ status: "ready", data: { pairs: [], excluded: 0 } });
  expect(parseSocrates(socratesFixture().replace("Max<br>Probability", "Confidence"))).toMatchObject({ status: "error", kind: "schema" });
  expect(parseSocrates(socratesFixture().replace("<td>0.07</td>", ""))).toMatchObject({ status: "error", kind: "schema" });
});

test("reads SATCAT details only for the requested catalog ID", () => {
  const csv = satcatFixture(101512);
  expect(parseSatcatCsv(csv, 101512)).toMatchObject({ status: "ready", data: { id: 101512, owner: "PRC", objectType: "PAY", launchSite: "JSC", opsStatus: "+" } });
  expect(parseSatcatCsv(csv, 25544)).toEqual({ status: "empty" });
});
