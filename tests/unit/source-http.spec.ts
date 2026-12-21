import { expect, test } from "@playwright/test";
import { canRetry, enforceMinRevalidate, fitsCacheEntry, jsonByteLength, parseRetryAfter, retryAllowedAt } from "@/lib/sources/http";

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

test("enforces provider minima while preserving longer cache lifetimes", () => {
  expect(enforceMinRevalidate("celestrak", 7_200, 7_200, true)).toBe(7_200);
  expect(enforceMinRevalidate("celestrak", 14_400, 7_200, true)).toBe(14_400);
  expect(enforceMinRevalidate("celestrak", 60, 7_200, false)).toBe(7_200);
  expect(() => enforceMinRevalidate("celestrak", 60, 7_200, true)).toThrow("at least 7200 seconds");
});

test("honors a Retry-After deadline or falls back to the cache interval", () => {
  const retrievedAt = Date.UTC(2026, 11, 21);
  expect(retryAllowedAt({ retrievedAt }, 7_200)).toBe(retrievedAt + 7_200_000);
  const retryAt = retrievedAt + 10_000;
  expect(retryAllowedAt({ retrievedAt, retryAt }, 1_800)).toBe(retryAt);
  expect(canRetry(retryAt, retryAt - 1)).toBe(false);
  expect(canRetry(retryAt, retryAt)).toBe(true);
  expect(canRetry(undefined, retrievedAt)).toBe(true);
});
