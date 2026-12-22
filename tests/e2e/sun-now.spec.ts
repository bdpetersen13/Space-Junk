import { expect } from "@playwright/test";
import { test } from "./support/fixtures";
import { json, swpcReply } from "./support/sources";
import { swpcProduct } from "../fixtures/swpc/products";

const path = "/consoles/sun";
const selector = '[data-panel="sun-now"]:not([data-state="loading"]):visible';
const scalesPath = "products/noaa-scales.json";
const kpPath = "planetary_k_index_1m.json";
const estimate = (kp: number, ageMinutes = 4) => json([{
  time_tag: new Date(Date.now() - ageMinutes * 60_000).toISOString().slice(0, -1),
  kp_index: Math.round(kp), estimated_kp: kp, kp: String(kp),
}]);

test("shows current Kp when geomagnetic storm history is empty", async ({ app, page }) => {
  app.upstream.reply("/swpc/", (url) => {
    if (!url.pathname.endsWith(scalesPath)) return swpcReply(url);
    const response = swpcProduct(scalesPath) as Record<string, { R: { Scale: string | null } }>;
    response["1"].R.Scale = null;
    return json(response);
  });
  await page.goto(app.url + path);
  const panel = page.locator(selector);
  await expect(panel).toHaveAttribute("data-state", "ready");
  await expect(panel.getByRole("heading", { name: "Quiet", exact: true })).toBeVisible();
  await expect(panel.getByRole("img", { name: "Kp index 1.67 out of 9" })).toBeVisible();
  await expect(panel.locator('[data-freshness="fresh"]')).toBeVisible();
  await expect(panel.getByText(/R—/)).toBeVisible();
  await expect(panel.locator("[data-forecast-kind]")).toHaveCount(24);
  await expect(page.locator('[data-panel="donki"]:not([data-state="loading"]):visible')).toHaveText(/No geomagnetic storms in the last 30 days/);
  await expect(page.getByText("No data", { exact: true })).toHaveCount(0);
});

test("labels a 40-minute-old estimate and mutes the gauge", async ({ app, page }) => {
  app.upstream.reply("/swpc/", (url) => url.pathname.endsWith(kpPath) ? estimate(8.33, 40) : swpcReply(url));
  await page.goto(app.url + path);
  const panel = page.locator(selector);
  await expect(panel.locator('[data-freshness="stale"]')).toBeVisible();
  await expect(panel.getByText(/Last estimate.*UTC/)).toBeVisible();
  await expect(panel.locator('img[src*="stale-data.png"]')).toBeVisible();
  const strokes = await panel.locator("[data-arc-band]").evaluateAll((arcs) => arcs.map((arc) => getComputedStyle(arc).stroke));
  expect(strokes).toHaveLength(3);
  expect(new Set(strokes).size).toBe(1);
});

test("retains Kp and forecast through a scales failure and retries just the scales feed", async ({ app, page }) => {
  app.upstream.reply("/swpc/", (url) => url.pathname.endsWith(scalesPath) ? json({}, 503) : swpcReply(url));
  await page.goto(app.url + path);
  const panel = page.locator(selector);
  await expect(panel).toHaveAttribute("data-state", "ready");
  await expect(panel.getByRole("alert")).toHaveText("NOAA SWPC scales returned HTTP 503.");
  await expect(panel.getByRole("img", { name: "Kp index 1.67 out of 9" })).toBeVisible();
  await expect(panel.getByRole("region", { name: "Three-day Kp forecast" })).toBeVisible();

  app.upstream.reply("/swpc/", swpcReply);
  await panel.getByRole("button", { name: "Retry" }).click();
  await expect(panel.getByText("G0 · none")).toBeVisible();
  const requests = app.upstream.requests("/swpc/");
  expect(requests.filter(({ url }) => url.pathname.endsWith(scalesPath))).toHaveLength(2);
  expect(requests.filter(({ url }) => url.pathname.endsWith(kpPath))).toHaveLength(1);
});

test("separates the estimated G band from the official level and keeps the expanded link", async ({ app, page }) => {
  app.upstream.reply("/swpc/", (url) => url.pathname.endsWith(kpPath) ? estimate(5.33) : swpcReply(url));
  await page.goto(`${app.url}${path}?apod=2026-12-05`);
  const panel = page.locator(selector);
  await expect(panel.getByRole("heading", { name: "Storm · G1 minor (estimated)", exact: true })).toBeVisible();
  await expect(panel.getByText("G0 · none")).toBeVisible();
  await expect(panel.locator('[data-gauge][data-band="storm"]')).toBeVisible();
  await panel.getByRole("link", { name: "Space Weather Now" }).click();
  await expect(page).toHaveURL(/\/panels\/sun-now\?apod=2026-12-05&from=sun$/);
  await expect(page.getByRole("link", { name: "Back to Sun" })).toBeVisible();

  await page.goto(app.url);
  await expect(page.locator('[data-panel="overview-tile-sun"]')).toContainText("Kp 5.33 · Storm (G1, est.)");
  await expect(page.locator('[data-panel="overview-alerts"]')).toHaveCount(0);
});

test("names both failures when the two primary products fail", async ({ app, page }) => {
  app.upstream.reply("/swpc/", (url) => {
    if (url.pathname.endsWith(scalesPath)) return json({}, 503);
    if (url.pathname.endsWith(kpPath)) return json([]);
    return swpcReply(url);
  });
  await page.goto(app.url + path);
  const panel = page.locator(selector);
  await expect(panel).toHaveAttribute("data-state", "error");
  await expect(panel.getByRole("alert")).toHaveText([
    "NOAA SWPC scales returned HTTP 503.", "NOAA SWPC Kp estimate returned an unexpected response format.",
  ]);
});
