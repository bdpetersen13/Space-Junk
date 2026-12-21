import { expect, test } from "@playwright/test";
import { fitsCacheEntry, jsonByteLength, parseRetryAfter } from "@/lib/sources/http";

test("parses Retry-After seconds and future HTTP dates", () => {
  const now = Date.UTC(2026, 11, 21);
  expect(parseRetryAfter(" 60 ", now)).toBe(now + 60_000);
  expect(parseRetryAfter(new Date(now + 60_000).toUTCString(), now)).toBe(now + 60_000);
  for (const value of [null, "-1", "1.5", "unknown", new Date(now - 60_000).toUTCString()]) {
    expect(parseRetryAfter(value, now)).toBeUndefined();
  }
});

test("budgets UTF-8 payload bytes and the cache's escaped representation", () => {
  const payload = { text: "☀" };
  expect(jsonByteLength(payload)).toBe(14);
  expect(fitsCacheEntry(payload, 14)).toBe(true);
  expect(fitsCacheEntry(payload, 13)).toBe(false);
  expect(fitsCacheEntry(Array(370_000).fill("x"), 1_800_000)).toBe(false);
});
