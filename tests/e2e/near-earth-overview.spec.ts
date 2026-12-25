import { expect } from "@playwright/test";
import {
  cad60dFixture,
  cadApophisFixture,
  cadPha60dFixture,
  fireballFixture,
  sbdbApophisFixture,
  scoutFixture,
  sentryFixture,
} from "../fixtures/jpl/example";
import { test } from "./support/fixtures";
import { startMockUpstream } from "./support/mock-upstream";
import { withNextApp } from "./support/next-app";
import { jplSsdReply, json } from "./support/sources";

const tileSelector = '[data-panel="overview-tile-near-earth"]:not([data-state="loading"]):visible';

function readyJplReply(url: URL) {
  if (url.pathname.endsWith("/cad.api")) {
    if (url.searchParams.get("des") === "99942") return json(cadApophisFixture);
    if (url.searchParams.get("pha") === "true") return json(cadPha60dFixture);
    return json(cad60dFixture);
  }
  if (url.pathname.endsWith("/sentry.api")) return json(sentryFixture);
  if (url.pathname.endsWith("/scout.api")) return json(scoutFixture);
  if (url.pathname.endsWith("/fireball.api")) return json(fireballFixture);
  if (url.pathname.endsWith("/sbdb.api") && url.searchParams.get("sstr") === "99942") {
    return json(sbdbApophisFixture);
  }
  return jplSsdReply(url);
}

test("AC-OVR-01: Overview adds no JPL SSD requests beyond what the Near-Earth console makes on a cold cache", async ({
  request,
}) => {
  async function read(path: string) {
    const upstream = await startMockUpstream();
    upstream.reply("/jpl/", readyJplReply);
    try {
      await withNextApp(upstream.origin, async (origin) => {
        const response = await request.get(origin + path);
        expect(response.ok()).toBe(true);
        await response.body();
      });
      return upstream.requests("/jpl/").map(({ url }) =>
        `${url.pathname.split("/").slice(3).join("/")}${url.search}`,
      );
    } finally {
      await upstream.close();
    }
  }

  const home = await read("/");
  const nearEarthConsole = await read("/consoles/near-earth");

  expect(home).toHaveLength(3);
  expect(new Set(home).size).toBe(3);
  for (const query of home) {
    expect(query.startsWith("cad.api?")).toBe(true);
    expect(nearEarthConsole.filter((item) => item === query)).toHaveLength(1);
  }
});

test("populates the Near-Earth Overview tile, removes transition Panels section, and preserves query params into the console", async ({
  app,
  page,
}) => {
  app.upstream.reply("/jpl/", readyJplReply);
  await page.goto(`${app.url}/?apod=2026-12-05`);

  await expect(page.locator('[data-panel="neows"]')).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Panels", exact: true })).toHaveCount(0);

  const tile = page.locator(tileSelector);
  await expect(tile).toHaveAttribute("data-state", "ready");
  await expect(tile).toContainText("2026 YP · 1.41 LD · Dec 27");
  await expect(tile).toContainText("3 objects within 10 LD in 60 days");
  await expect(tile).toContainText(/Apophis 2029: \d+ days/);

  await tile.click();
  await expect(page).toHaveURL(/\/consoles\/near-earth\?apod=2026-12-05$/);
  await expect(page.getByRole("link", { name: "Near-Earth", exact: true })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

test("distinguishes empty, stale, and error states on the Near-Earth Overview tile", async ({
  app,
  page,
  request,
}) => {
  await page.goto(app.url);
  await expect(page.locator(tileSelector)).toHaveAttribute("data-state", "empty");
  await expect(page.locator(tileSelector)).toContainText("No close approaches");

  const staleUpstream = await startMockUpstream();
  staleUpstream.reply("/jpl/", readyJplReply);
  try {
    await withNextApp(
      staleUpstream.origin,
      async (origin) => {
        await page.goto(origin);
        const tile = page.locator(tileSelector);
        await expect(tile).toHaveAttribute("data-state", "ready");
        await expect(tile).toHaveAttribute("data-freshness", "stale");
      },
      { retrievalClockOffsetMs: -3 * 3_600_000 },
    );
  } finally {
    await staleUpstream.close();
  }

  const errorUpstream = await startMockUpstream();
  errorUpstream.reply("/jpl/", json({}, 503));
  try {
    await withNextApp(errorUpstream.origin, async (origin) => {
      const html = await (await request.get(origin)).text();
      expect(html).toContain('data-panel="overview-tile-near-earth" data-state="error" data-error-kind="http"');
      expect(html).toContain("JPL SSD service temporarily unavailable (HTTP 503).");
    });
  } finally {
    await errorUpstream.close();
  }
});
