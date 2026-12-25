import { expect, test } from "@playwright/test";
import { parseRtswMag, parseRtswWind, rtswBucketCount } from "@/lib/sources/swpc/rtsw";
import { jsonByteLength } from "@/lib/sources/http";

const base = Date.UTC(2026, 11, 20);
const minute = 60_000;
const at = (minutes: number) => new Date(base + minutes * minute).toISOString();

function wind(minutes: number, proton_speed: number | string | null, proton_density: number | null,
  source = "ACE", active = true) {
  return { time_tag: at(minutes), source, active, proton_speed, proton_density };
}

test("reduces per-reading means, preserves gaps, and marks the time of a source change", () => {
  const series = parseRtswWind([
    wind(19, 900, 9, "IMAP", false),
    wind(18, 401, 1, "SOLAR1"),
    wind(16, 399, 4, "SOLAR1"),
    wind(8, 403, null),
    wind(5, 401, 2),
    wind(-1_441, 765, 7),
  ]);
  expect(series?.buckets).toHaveLength(rtswBucketCount);
  expect(series?.buckets.slice(-4)).toEqual([
    null,
    { primary: 402, secondary: 2, source: "ACE" },
    null,
    { primary: 400, secondary: 2.5, source: "SOLAR1" },
  ]);
  expect(series?.sourceChanges).toEqual([{ observedAt: base + 16 * minute, previous: "ACE", source: "SOLAR1" }]);
  expect(series?.lastActive?.observedAt).toBe(base + 18 * minute);
  expect(series?.latestTime).toBe(base + 19 * minute);
});

test("keeps an absent active source distinct from invalid values", () => {
  expect(parseRtswWind([wind(1, "395.2", 1)])).toBeNull();
  expect(parseRtswWind([wind(0, 400, 2), wind(1_500, 412, 1, "ACE", false)])?.lastActive).toBeNull();
  expect(parseRtswMag([{ time_tag: at(1), source: "ACE", active: true, bt: 0, bz_gsm: -3 }])
    ?.buckets.at(-1)).toEqual({ primary: 0, secondary: -3, source: "ACE" });
  expect(parseRtswMag([{ time_tag: at(1), source: "ACE", active: true, bt: 0, bz_gsm: "-3" }])).toBeNull();
});

test("reduces full-size interleaved one-minute arrays below 40 KB together", () => {
  const windRows = [];
  const magRows = [];
  for (let index = 0; index < 7_200; index++) {
    const activeSource = index < 6_500 ? "ACE" : "SOLAR1";
    for (const source of ["ACE", "IMAP", "SOLAR1"]) {
      const active = source === activeSource;
      windRows.push({ ...wind(index, 410.9372 + index / 17, 4 + index / 41, source, active), proton_vx_gse: -405 });
      magRows.push({ time_tag: at(index), source, active, bt: 5 + index / 574, bz_gsm: Math.cos(index) * 10 });
    }
  }
  expect(jsonByteLength(windRows)).toBeGreaterThan(2_000_000);
  expect(jsonByteLength([parseRtswWind(windRows), parseRtswMag(magRows)])).toBeLessThan(40_000);
});
