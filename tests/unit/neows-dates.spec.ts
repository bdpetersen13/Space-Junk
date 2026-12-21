import { expect, test } from "@playwright/test";
import { getNeoDateBand } from "@/lib/sources/neows/dates";

test("includes seven UTC dates across a year boundary", () => {
  expect(getNeoDateBand("2026-12-29")).toEqual({ start: "2026-12-29", end: "2027-01-04" });
});
