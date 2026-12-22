import { expect } from "@playwright/test";
import { test } from "./support/fixtures";
import { startMockUpstream } from "./support/mock-upstream";
import { withNextApp } from "./support/next-app";
import { json, swpcReply } from "./support/sources";

const tile = '[data-panel="overview-tile-sun"]:visible';
const weather = '[data-now-row="space-weather"]:visible';

function productRequests(upstream: Awaited<ReturnType<typeof startMockUpstream>>) {
  return ["/swpc/", "/donki/", "/gst/"].flatMap((prefix) =>
    upstream.requests(prefix).map(({ url }) => `${prefix}${url.pathname.split("/").slice(3).join("/")}${url.search}`));
}

test("Overview adds no Sun source requests compared with the Sun console on a cold cache", async ({ request }) => {
  async function read(path: string) {
    const upstream = await startMockUpstream();
    try {
      await withNextApp(upstream.origin, "fixture-secret", async (origin) => {
        const response = await request.get(origin + path);
        expect(response.ok()).toBe(true);
        await response.body();
      });
      return productRequests(upstream);
    } finally {
      await upstream.close();
    }
  }

  const home = await read("/");
  const consoleRequests = await read("/consoles/sun");
  expect(home).toHaveLength(3);
  expect(new Set(home).size).toBe(3);
  for (const product of home) expect(consoleRequests).toContain(product);
});

test("ships Sun navigation and the tile with data, then opens Sun without losing APOD date", async ({ app, page }) => {
  await page.goto(`${app.url}/?apod=2026-12-05`);
  await expect(page.locator(tile)).toHaveAttribute("data-state", "ready");
  await expect(page.locator(tile)).toContainText("Kp 1.67 · Quiet");
  await expect(page.locator(tile)).toContainText("Tomorrow: G1 minor expected");
  await expect(page.locator(tile)).toContainText("Latest flare: B2.7");
  await expect(page.locator(weather)).toContainText("Kp 1.67 · Quiet");
  await expect(page.locator('[data-panel="donki"]')).toHaveCount(0);
  await page.locator(tile).click();
  await expect(page).toHaveURL(/\/consoles\/sun\?apod=2026-12-05$/);
  await expect(page.getByRole("link", { name: "Sun", exact: true })).toHaveAttribute("aria-current", "page");
});

test("distinguishes stale and unavailable Sun summaries", async ({ app, page }) => {
  app.upstream.reply("/swpc/", (url) => url.pathname.endsWith("planetary_k_index_1m.json")
    ? json([{ estimated_kp: 1.67, time_tag: new Date(Date.now() - 2_400_000).toISOString() }])
    : swpcReply(url));
  await page.goto(app.url);
  await expect(page.locator(tile)).toHaveAttribute("data-freshness", "stale");
  await expect(page.locator(weather)).toContainText("Stale");
});

test("shows the source's error on the Sun tile and quietly in Now", async ({ app, page }) => {
  app.upstream.reply("/swpc/", (url) => url.pathname.endsWith("planetary_k_index_1m.json") ? json({}, 503) : swpcReply(url));
  await page.goto(app.url);
  await expect(page.locator(tile)).toHaveAttribute("data-state", "error");
  await expect(page.locator(tile)).toContainText("Space weather unavailable");
  await expect(page.locator(tile)).toContainText("HTTP 503");
  await expect(page.locator(weather).getByText("Space weather unavailable")).toHaveAttribute("title", /HTTP 503/);
});
