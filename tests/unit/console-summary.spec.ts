import { expect, test } from "@playwright/test";
import { isConsoleSummaryStale } from "@/lib/console-summary";

test("uses the provider timestamp and keeps the threshold inclusive", () => {
  const summary = { observedAt: 1_000, retrievedAt: 2_000, staleAfterMs: 500 };
  expect(isConsoleSummaryStale(summary, 1_500)).toBe(false);
  expect(isConsoleSummaryStale(summary, 1_501)).toBe(true);
});

test("falls back to retrieval time when the provider supplies no timestamp", () => {
  const summary = { observedAt: null, retrievedAt: 2_000, staleAfterMs: 500 };
  expect(isConsoleSummaryStale(summary, 2_500)).toBe(false);
  expect(isConsoleSummaryStale(summary, 2_501)).toBe(true);
});
