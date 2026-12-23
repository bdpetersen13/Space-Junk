import { expect } from "@playwright/test";
import { naturalEvents, sampleDisasters, sampleQuakes } from "../fixtures/earth/example";
import { test } from "./support/fixtures";
import { startMockUpstream } from "./support/mock-upstream";
import { withNextApp } from "./support/next-app";
import { json } from "./support/sources";

const tileSelector = '[data-panel="overview-tile-earth"]:not([data-state="loading"]):visible';
const homeFeeds = ["/eonet/", "/usgs/", "/gdacs/", "/gml/"] as const;
const earthOnlyFeeds = ["/gibs/", "/nhc/", "/gistemp/", "/nsidc/", "/epic/", "/epic-image/"] as const;

test("shares EONET and reuses only Earth console queries on a cold Overview", async ({ request }) => {
  async function read(path: string) {
    const upstream = await startMockUpstream();
    try {
      await withNextApp(upstream.origin, "fixture-secret", async (origin) => {
        const response = await request.get(origin + path);
        expect(response.ok()).toBe(true);
        await response.body();
      });
      if (path === "/") {
        for (const prefix of earthOnlyFeeds) expect(upstream.requests(prefix)).toHaveLength(0);
      }
      return homeFeeds.flatMap((prefix) =>
        upstream.requests(prefix).map(({ url }) => prefix + url.pathname.split("/").slice(3).join("/") + url.search));
    } finally {
      await upstream.close();
    }
  }

  const home = await read("/");
  const earth = await read("/consoles/earth");
  expect(home).toHaveLength(4);
  expect(new Set(home).size).toBe(4);
  for (const query of home) expect(earth.filter((request) => request === query)).toHaveLength(1);
});

test("links a data-backed Earth tile and keeps APOD as the Overview hero", async ({ app, page }) => {
  app.upstream.reply("/eonet/", json(naturalEvents));
  app.upstream.reply("/usgs/", json(sampleQuakes()));
  app.upstream.reply("/gdacs/", json(sampleDisasters()));
  app.upstream.reply("/gml/", { body: "# measurements\n2026,12,18,2026.9616,431.32\n" });
  await page.goto(`${app.url}/?apod=2026-12-05`);
  const tile = page.locator(tileSelector);
  await expect(tile).toHaveAttribute("data-state", "ready");
  await expect(tile).toContainText("1 active natural event");
  await expect(tile).toContainText("Largest quake in 24 h: M 6.2");
  await expect(tile).toContainText("GDACS: 1 Orange");
  await expect(tile).toContainText("CO₂ 431.32 ppm (Dec 18)");
  await expect(page.locator('[data-panel="apod"]:visible')).toBeVisible();
  await expect(page.locator('[data-panel="eonet"]')).toHaveCount(0);
  await tile.click();
  await expect(page).toHaveURL(/\/consoles\/earth\?apod=2026-12-05$/);
  await expect(page.getByRole("link", { name: "Earth", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(page.locator('[data-panel="eonet"]:not([data-state="loading"]):visible')).toHaveAttribute("data-state", "ready");
});

test("keeps a valid empty Earth tile distinct from an EONET failure", async ({ app, page, request }) => {
  await page.goto(app.url);
  await expect(page.locator(tileSelector)).toHaveAttribute("data-state", "empty");
  await expect(page.locator(tileSelector)).toContainText("No active natural events");

  const upstream = await startMockUpstream();
  upstream.reply("/eonet/", json({}, 503));
  try {
    await withNextApp(upstream.origin, "fixture-secret", async (origin) => {
      const content = await (await request.get(origin)).text();
      expect(content).toMatch(/data-panel="overview-tile-earth" data-state="error" data-error-kind="http"/);
      expect(content).toContain("NASA EONET returned HTTP 503");
    });
  } finally {
    await upstream.close();
  }
});

test("keeps a cached Earth count visible with stale styling", async ({ page }) => {
  const upstream = await startMockUpstream();
  upstream.reply("/eonet/", json(naturalEvents));
  try {
    await withNextApp(upstream.origin, "fixture-secret", async (origin) => {
      await page.goto(origin);
      const tile = page.locator(tileSelector);
      await expect(tile).toHaveAttribute("data-state", "ready");
      await expect(tile).toHaveAttribute("data-freshness", "stale");
      await expect(tile).toContainText("1 active natural event");
    }, { retrievalClockOffsetMs: -20 * 60_000 });
  } finally {
    await upstream.close();
  }
});
