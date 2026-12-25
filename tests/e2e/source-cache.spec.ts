import { expect } from "@playwright/test";
import { test } from "./support/fixtures";
import { json } from "./support/sources";

const apod = '[data-panel="apod"]';
const prefix = "/apod-basic/";

test("blocks an upstream redirect to a non-allowlisted origin", async ({ app, page }) => {
  app.upstream.reply(prefix, json({}, 302, { Location: "http://127.0.0.1:1/not-allowed" }));
  await page.goto(`${app.url}/panels/apod`);
  const error = page.locator(apod).getByRole("alert");
  await expect(error).toContainText("Blocked outside the test allowlist: http://127.0.0.1:1");
  await expect(page.locator(apod).locator("[data-error-kind]")).toHaveAttribute("data-error-kind", "request");
  expect(app.upstream.requests(prefix)).toHaveLength(1);
});

test("negotiates compression and caches a typed error for an oversized response", async ({ app, page }) => {
  app.upstream.reply(prefix, json([{ explanation: "x".repeat(1_800_000) }]));
  await page.goto(`${app.url}/panels/apod`);
  await expect(page.locator(apod).getByRole("alert")).toContainText(
    "NASA APOD response too large to cache after reduction.",
  );
  await expect(page.locator(apod).locator("[data-error-kind]")).toHaveAttribute("data-error-kind", "schema");
  await page.reload();
  await expect(page.locator(apod).getByRole("alert")).toBeVisible();
  const requests = app.upstream.requests(prefix);
  expect(requests).toHaveLength(1);
  expect(requests[0].headers["accept-encoding"]).toMatch(/\b(gzip|br)\b/);
  expect(requests[0].headers["user-agent"]).toMatch(/^SpaceJunkDashboard\/1\.0/);
});
