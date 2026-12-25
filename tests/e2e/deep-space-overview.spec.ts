import { expect } from "@playwright/test";
import {
  dsnAc01FeedXml,
  dsnConfigFixtureXml,
  makeHorizonsResponse,
} from "../fixtures/deep-space/example";
import { test } from "./support/fixtures";
import { startMockUpstream } from "./support/mock-upstream";
import { withNextApp } from "./support/next-app";
import { json } from "./support/sources";

const tileSelector = '[data-panel="overview-tile-deep-space"]:not([data-state="loading"]):visible';
const teaserSelector = '[data-panel="overview-spotlight-teaser"]:visible';
const xml = (body: string, status = 200) => ({ body, status, headers: { "Content-Type": "application/xml" } });

const homeDeepSpacePrefixes = ["/dsn-feed/", "/dsn-config/", "/horizons/"] as const;
const consoleOnlyPrefixes = ["/exoplanets/", "/mars-raw/"] as const;

test("AC-OVR-01: Overview reuses only primary Deep Space queries on a cold cache and holds the 30 s DSN cache window", async ({ request }) => {
  async function read(path: string, repeatWithinWindow = false) {
    const upstream = await startMockUpstream();
    upstream.reply("/dsn-feed/", xml(dsnAc01FeedXml));
    upstream.reply("/dsn-config/", xml(dsnConfigFixtureXml));
    upstream.reply("/horizons/", (url) => json(makeHorizonsResponse(url.searchParams.get("COMMAND") ?? "-31")));
    try {
      await withNextApp(upstream.origin, async (origin) => {
        const first = await request.get(origin + path);
        expect(first.ok()).toBe(true);
        await first.body();
        if (repeatWithinWindow) {
          const second = await request.get(origin + path);
          expect(second.ok()).toBe(true);
          await second.body();
        }
      });
      if (path === "/") {
        for (const prefix of consoleOnlyPrefixes) {
          expect(upstream.requests(prefix)).toHaveLength(0);
        }
      }
      return homeDeepSpacePrefixes.flatMap((prefix) =>
        upstream.requests(prefix).map(({ url }) =>
          `${prefix}${url.pathname.split("/").slice(3).join("/")}${url.search}`,
        ),
      );
    } finally {
      await upstream.close();
    }
  }

  const home = await read("/", true);
  const deepSpace = await read("/consoles/deep-space");
  expect(home).toHaveLength(3);
  expect(new Set(home).size).toBe(3);
  for (const query of home) {
    expect(deepSpace.filter((req) => req === query)).toHaveLength(1);
  }
});

test("links the Deep Space tile and Observatory Spotlight teaser while preserving query parameters", async ({ app, page }) => {
  app.upstream.reply("/dsn-feed/", xml(dsnAc01FeedXml));
  app.upstream.reply("/dsn-config/", xml(dsnConfigFixtureXml));
  app.upstream.reply("/horizons/", (url) => json(makeHorizonsResponse(url.searchParams.get("COMMAND") ?? "-31")));

  await page.goto(`${app.url}/?apod=2026-12-05`);

  const tile = page.locator(tileSelector);
  await expect(tile).toHaveAttribute("data-state", "ready");
  await expect(tile).toContainText("Tracking 2 spacecraft");
  await expect(tile).toContainText("Voyager 1: signal takes 24 h 3 min to reach us");
  await expect(tile).toContainText("Spotlight: Roman's first images");

  const teaser = page.locator(teaserSelector);
  await expect(teaser).toContainText("First light");
  await expect(teaser).toContainText("Roman's first images (collage)");
  await expect(teaser).toHaveAttribute("href", "/panels/deep-space-spotlight?apod=2026-12-05");

  await tile.click();
  await expect(page).toHaveURL(/\/consoles\/deep-space\?apod=2026-12-05$/);
  await expect(page.getByRole("link", { name: "Deep Space", exact: true })).toHaveAttribute("aria-current", "page");
});

test("distinguishes empty, stale, and error states on the Deep Space Overview tile", async ({ app, page, request }) => {
  await page.goto(app.url);
  await expect(page.locator(tileSelector)).toHaveAttribute("data-state", "empty");
  await expect(page.locator(tileSelector)).toContainText("No spacecraft tracked");

  const staleUpstream = await startMockUpstream();
  staleUpstream.reply("/dsn-feed/", xml(dsnAc01FeedXml));
  staleUpstream.reply("/dsn-config/", xml(dsnConfigFixtureXml));
  try {
    await withNextApp(staleUpstream.origin, async (origin) => {
      await page.goto(origin);
      const tile = page.locator(tileSelector);
      await expect(tile).toHaveAttribute("data-state", "ready");
      await expect(tile).toHaveAttribute("data-freshness", "stale");
    }, { retrievalClockOffsetMs: -10 * 60_000 });
  } finally {
    await staleUpstream.close();
  }

  const errorUpstream = await startMockUpstream();
  errorUpstream.reply("/dsn-feed/", xml("Unavailable", 503));
  try {
    await withNextApp(errorUpstream.origin, async (origin) => {
      const html = await (await request.get(origin)).text();
      expect(html).toContain('data-panel="overview-tile-deep-space" data-state="error" data-error-kind="http"');
      expect(html).toContain("NASA DSN Now returned HTTP 503");
    });
  } finally {
    await errorUpstream.close();
  }
});
