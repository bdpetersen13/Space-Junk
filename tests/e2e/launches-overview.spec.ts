import { expect } from "@playwright/test";
import {
  activeStationsFixture,
  astronautsInSpaceFixture,
  detailedNextLaunch,
  ll2Page,
  recentLaunchesFixture,
  upcomingEventsFixture,
  upcomingInFlightThenGo,
} from "../fixtures/ll2/example";
import { test } from "./support/fixtures";
import { startMockUpstream } from "./support/mock-upstream";
import { withNextApp } from "./support/next-app";
import { json } from "./support/sources";

const tileSelector = '[data-panel="overview-tile-launches-crew"]:not([data-state="loading"]):visible';
const nextLaunchRow = '[data-panel="overview-now"]:visible [data-now-row="next-launch"]';
const inSpaceRow = '[data-panel="overview-now"]:visible [data-now-row="in-space"]';

function ll2Reply(nowMs = Date.now()) {
  const upcoming = upcomingInFlightThenGo(nowMs);
  return (url: URL) => {
    if (url.pathname.endsWith("/launches/upcoming/")) {
      return url.searchParams.get("mode") === "detailed"
        ? json(detailedNextLaunch({ id: "launch-starlink-15-21", net: upcoming.results[1].net }))
        : json(upcoming);
    }
    if (url.pathname.endsWith("/launches/previous/")) return json(recentLaunchesFixture);
    if (url.pathname.endsWith("/space_stations/")) return json(activeStationsFixture);
    if (url.pathname.endsWith("/astronauts/")) return json(astronautsInSpaceFixture);
    if (url.pathname.endsWith("/events/upcoming/")) return json(upcomingEventsFixture);
    return json(ll2Page([]));
  };
}

test("AC-OVR-01: Overview adds no LL2 requests beyond what the Launches & Crew console makes on a cold cache", async ({ request }) => {
  async function read(path: string) {
    const upstream = await startMockUpstream();
    upstream.reply("/ll2/", ll2Reply());
    try {
      await withNextApp(upstream.origin, async (origin) => {
        const response = await request.get(origin + path);
        expect(response.ok()).toBe(true);
        await response.body();
      });
      return upstream.requests("/ll2/").map(({ url }) =>
        `${url.pathname.split("/").slice(3).join("/")}${url.search}`,
      );
    } finally {
      await upstream.close();
    }
  }

  const home = await read("/");
  const launchesConsole = await read("/consoles/launches-crew");
  expect(home).toHaveLength(3);
  expect(new Set(home).size).toBe(3);
  expect(launchesConsole).toHaveLength(6);
  expect(new Set(launchesConsole).size).toBe(6);
  for (const query of home) {
    expect(launchesConsole.filter((item) => item === query)).toHaveLength(1);
  }
});

test("populates the Launches & Crew tile and all three Now rows, preserving query parameters into the console", async ({ app, page }) => {
  app.upstream.reply("/ll2/", ll2Reply(Date.now()));
  app.upstream.reply("/iss/", json({ latitude: 18.42, longitude: -179.25 }));
  await page.goto(`${app.url}/?apod=2026-12-05`);

  await expect(page.locator(nextLaunchRow)).toHaveAttribute("data-state", "ready");
  await expect(page.locator(nextLaunchRow)).toContainText("T − 14:");
  await expect(page.locator(nextLaunchRow)).toContainText("Starlink Group 15-21");

  await expect(page.locator('[data-now-row="space-weather"]:visible')).toHaveAttribute("data-state", "ready");

  await expect(page.locator(inSpaceRow)).toHaveAttribute("data-state", "ready");
  await expect(page.locator(inSpaceRow)).toContainText("13 people");
  await expect(page.locator(inSpaceRow)).toContainText("ISS 7 · Tiangong 6");
  await expect(page.locator(inSpaceRow).locator('[data-now-row="iss"]')).toContainText("ISS · 18.42° N · 179.25° W");

  const tile = page.locator(tileSelector);
  await expect(tile).toHaveAttribute("data-state", "ready");
  await expect(tile).toContainText("Next: Starlink Group 15-21");
  await expect(tile).toContainText("13 people in space (ISS 7 · Tiangong 6)");
  await expect(tile).toContainText("Next event:");
  await expect(tile).toContainText("Crew-13 Crew Dragon Relocation");

  await tile.click();
  await expect(page).toHaveURL(/\/consoles\/launches-crew\?apod=2026-12-05$/);
  await expect(page.getByRole("link", { name: "Launches & Crew", exact: true })).toHaveAttribute("aria-current", "page");
});

test("distinguishes empty, stale, and error states for the Launches & Crew tile and Now rows", async ({ app, page, request }) => {
  await page.goto(app.url);
  await expect(page.locator(tileSelector)).toHaveAttribute("data-state", "empty");
  await expect(page.locator(tileSelector)).toContainText("No upcoming launches listed");
  await expect(page.locator(nextLaunchRow)).toHaveAttribute("data-state", "empty");
  await expect(page.locator(inSpaceRow)).toHaveAttribute("data-state", "empty");

  // Stale tile past 60 minutes
  const staleUpstream = await startMockUpstream();
  staleUpstream.reply("/ll2/", ll2Reply());
  try {
    await withNextApp(staleUpstream.origin, async (origin) => {
      await page.goto(origin);
      const tile = page.locator(tileSelector);
      await expect(tile).toHaveAttribute("data-state", "ready");
      await expect(tile).toHaveAttribute("data-freshness", "stale");
    }, { retrievalClockOffsetMs: -90 * 60_000 });
  } finally {
    await staleUpstream.close();
  }

  // Upstream HTTP failure shows error on tile and muted unavailable rows in Now
  const errorUpstream = await startMockUpstream();
  errorUpstream.reply("/ll2/", json({}, 503));
  try {
    await withNextApp(errorUpstream.origin, async (origin) => {
      await page.goto(origin);
      const tile = page.locator(tileSelector);
      await expect(tile).toHaveAttribute("data-state", "error");
      await expect(tile).toContainText("Launches & Crew unavailable");
      await expect(tile).toContainText("Launch Library 2 returned HTTP 503");

      await expect(page.locator(nextLaunchRow)).toHaveAttribute("data-state", "error");
      await expect(page.locator(nextLaunchRow).locator("a")).toHaveAttribute("title", /HTTP 503/);
      await expect(page.locator(nextLaunchRow)).toContainText("Launch data unavailable");

      await expect(page.locator(inSpaceRow)).toHaveAttribute("data-state", "error");
      await expect(page.locator(inSpaceRow).locator("a").first()).toHaveAttribute("title", /HTTP 503/);
      await expect(page.locator(inSpaceRow)).toContainText("Crew data unavailable");

      const raw = await (await request.get(origin)).text();
      expect(raw).toContain('data-panel="overview-tile-launches-crew" data-state="error" data-error-kind="http"');
    });
  } finally {
    await errorUpstream.close();
  }
});
