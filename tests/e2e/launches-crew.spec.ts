import { expect } from "@playwright/test";
import {
  activeStationsFixture,
  astronautsInSpaceFixture,
  detailedNextLaunch,
  ll2Page,
  monthPrecisionLaunch,
  pastNetStillGoLaunch,
  recentLaunchesFixture,
  upcomingEventsFixture,
  upcomingInFlightThenGo,
} from "../fixtures/ll2/example";
import { test } from "./support/fixtures";
import { startMockUpstream } from "./support/mock-upstream";
import { withNextApp } from "./support/next-app";
import { json } from "./support/sources";

const panel = (id: string) => `[data-panel="${id}"]:not([data-state="loading"]):visible`;

function fullLl2Reply(nowMs = Date.now()) {
  const upcoming = upcomingInFlightThenGo(nowMs);
  const heroNet = upcoming.results[1].net;
  return (url: URL) => {
    if (url.pathname.endsWith("/launches/upcoming/")) {
      return url.searchParams.get("mode") === "detailed"
        ? json(detailedNextLaunch({ id: "launch-starlink-15-21", net: heroNet }))
        : json(upcoming);
    }
    if (url.pathname.endsWith("/launches/previous/")) return json(recentLaunchesFixture);
    if (url.pathname.endsWith("/space_stations/")) return json(activeStationsFixture);
    if (url.pathname.endsWith("/astronauts/")) return json(astronautsInSpaceFixture);
    if (url.pathname.endsWith("/events/upcoming/")) return json(upcomingEventsFixture);
    return json(ll2Page([]));
  };
}

test("renders Launches & Crew panels, skips In Flight hero (AC-LNC-06), filters non-humans (AC-LNC-02), and discloses crew count discrepancy (AC-LNC-03)", async ({ app, page }) => {
  app.upstream.reply("/ll2/", fullLl2Reply(Date.now()));
  await page.goto(`${app.url}/consoles/launches-crew`);

  const nextLaunch = page.locator(panel("launches-next"));
  await expect(nextLaunch).toHaveAttribute("data-state", "ready");
  await expect(nextLaunch).toContainText("Starlink Group 15-21");
  await expect(nextLaunch).not.toContainText("Amazon Leo (LF-04)");
  await expect(nextLaunch).toContainText("Falcon 9 Block 5 · SpaceX");
  await expect(nextLaunch).toContainText("T − 14:");
  await expect(nextLaunch).toContainText("85% favorable · Cumulus Cloud Rule");
  await expect(nextLaunch).toContainText("Credit: SpaceX");
  await expect(nextLaunch.getByRole("link", { name: "CC BY-NC 2.0" })).toHaveAttribute(
    "href",
    "https://creativecommons.org/licenses/by-nc/2.0/",
  );
  await expect(nextLaunch.getByRole("link", { name: /Watch webcast/ })).toHaveAttribute(
    "href",
    "https://www.youtube.com/watch?v=starlink1521",
  );

  // Schedule disclosure expands mission details
  const upcoming = page.locator(panel("launches-upcoming"));
  await expect(upcoming).toHaveAttribute("data-state", "ready");
  await upcoming.locator("summary").filter({ hasText: "Starlink Group 15-21" }).click();
  await expect(upcoming).toContainText("A batch of satellites for the Starlink mega-constellation.");
  await expect(upcoming).toContainText("Space Launch Complex 40 · Cape Canaveral SFS, FL, USA");

  // Recent launches shows YTD orbital attempts and expandable failure reason
  const recent = page.locator(panel("launches-recent"));
  await expect(recent).toHaveAttribute("data-state", "ready");
  await expect(recent).toContainText("Orbital launch attempts in 2026: 283");
  await expect(recent).toContainText("Success");
  await expect(recent).toContainText("Failure");
  await expect(recent).toContainText("Partial Failure");
  await recent.locator("summary", { hasText: "Failure reason" }).first().click();
  await expect(recent).toContainText("Flight termination system triggered during first-stage burn.");

  // AC-LNC-02 and AC-LNC-03 in People in Space
  const crew = page.locator(panel("crew-in-space"));
  await expect(crew).toHaveAttribute("data-state", "ready");
  await expect(crew).toContainText("13 people aboard two stations");
  await expect(crew).toContainText("International Space Station");
  await expect(crew).toContainText("7 aboard · Expedition 75 · 6 vehicles docked");
  await expect(crew).toContainText("Tiangong space station");
  await expect(crew).toContainText("6 aboard · Shenzhou 23, Shenzhou 24 · 2 vehicles docked");
  await expect(crew).toContainText("Names (10 of 13 listed by Launch Library 2)");
  await expect(crew).toContainText("Jessica Watkins (NASA)");
  await expect(crew).toContainText("Tang Hongbo (CNSA)");
  await expect(crew).not.toContainText("Starman");
  await expect(crew).not.toContainText("Laika");

  // Upcoming events
  const events = page.locator(panel("crew-events"));
  await expect(events).toHaveAttribute("data-state", "ready");
  await expect(events).toContainText("Crew-13 Crew Dragon Relocation");
  await expect(events).toContainText("Spacecraft Relocation");
  await expect(events).toContainText("Solar Orbiter Venus Flyby");
  await expect(events).toContainText("Boeing Starliner-1 Docking");

  // Expanded view and return link
  await nextLaunch.getByRole("link", { name: "Next Launch" }).click();
  await expect(page).toHaveURL(/\/panels\/launches-next\?from=launches-crew$/);
  await expect(page.getByRole("heading", { level: 1, name: "Next Launch" })).toBeVisible();
  await page.getByRole("link", { name: "Back to Launches & Crew" }).click();
  await expect(page).toHaveURL(/\/consoles\/launches-crew(\?from=launches-crew)?$/);
});

test("AC-LNC-01: Month precision shows NET month with no countdown or time of day", async ({ app, page }) => {
  app.upstream.reply("/ll2/", (url) => {
    if (url.pathname.endsWith("/launches/upcoming/")) {
      return json(ll2Page([monthPrecisionLaunch]));
    }
    return json(ll2Page([]));
  });
  await page.goto(`${app.url}/panels/launches-next`);

  const nextLaunch = page.locator(panel("launches-next"));
  await expect(nextLaunch).toHaveAttribute("data-state", "ready");
  await expect(nextLaunch).toContainText("Blue Ring Pathfinder 2");
  await expect(nextLaunch).toContainText("NET January 2027");
  await expect(nextLaunch.locator('abbr[title="No earlier than"]')).toHaveText("NET");
  await expect(nextLaunch).not.toContainText("T −");
  await expect(nextLaunch).not.toContainText("00:00");
});

test("AC-LNC-05: past T-0 while still Go shows awaiting update and never negative numbers, and falls back when detailed webcast fails", async ({ app, page }) => {
  const pastLaunch = pastNetStillGoLaunch(Date.now());
  app.upstream.reply("/ll2/", (url) => {
    if (url.pathname.endsWith("/launches/upcoming/")) {
      return url.searchParams.get("mode") === "detailed"
        ? json({}, 503)
        : json(ll2Page([pastLaunch]));
    }
    return json(ll2Page([]));
  });
  await page.goto(`${app.url}/panels/launches-next`);

  const nextLaunch = page.locator(panel("launches-next"));
  await expect(nextLaunch).toHaveAttribute("data-state", "ready");
  await expect(nextLaunch).toContainText("Owl The Way Up");
  await expect(nextLaunch).toContainText("Launch time reached · awaiting update");
  await expect(nextLaunch).not.toContainText("T − -");
  await expect(nextLaunch).toContainText("Webcast links unavailable");
});

test("AC-LNC-04: HTTP 429 rate limit is distinct from valid empty launches and respects Retry-After backoff", async ({ app, page }) => {
  // Valid empty state on default empty upstream
  await page.goto(`${app.url}/consoles/launches-crew`);
  await expect(page.locator(panel("launches-next"))).toHaveAttribute("data-state", "empty");
  await expect(page.locator(panel("launches-next"))).toContainText("No upcoming launches listed.");
  await expect(page.locator(panel("launches-upcoming"))).toHaveAttribute("data-state", "empty");
  await expect(page.locator(panel("launches-recent"))).toHaveAttribute("data-state", "empty");
  await expect(page.locator(panel("crew-events"))).toHaveAttribute("data-state", "empty");
  await expect(page.locator(panel("crew-events"))).toContainText("No upcoming events listed.");

  // Fresh app instance for HTTP 429 with Retry-After: 1200
  const upstream = await startMockUpstream();
  upstream.reply("/ll2/", json({ detail: "Request was throttled." }, 429, { "Retry-After": "1200" }));
  try {
    await withNextApp(upstream.origin, async (origin) => {
      await page.goto(`${origin}/panels/launches-next`);
      const nextLaunch = page.locator(panel("launches-next"));
      await expect(nextLaunch).toHaveAttribute("data-state", "error");
      await expect(nextLaunch.locator('[data-error-kind="rate_limit"]')).toBeVisible();
      await expect(nextLaunch.getByRole("alert")).toContainText("Launch data paused");
      await expect(nextLaunch.getByRole("alert")).toContainText("Rate limit reached");
      await expect(nextLaunch.getByRole("alert")).toContainText("Resets at");
      await expect(nextLaunch).not.toContainText("No upcoming launches listed.");
      await expect(nextLaunch.getByRole("button", { name: /Next attempt after/ })).toBeDisabled();
    });
  } finally {
    await upstream.close();
  }
});

test("stations and astronauts fail independently in People in Space", async ({ page }) => {
  // Case 1: stations fails, astronauts succeeds -> names shown without headline count
  const upstream1 = await startMockUpstream();
  upstream1.reply("/ll2/", (url) => {
    if (url.pathname.endsWith("/space_stations/")) return json({}, 503);
    if (url.pathname.endsWith("/astronauts/")) return json(astronautsInSpaceFixture);
    return json(ll2Page([]));
  });
  try {
    await withNextApp(upstream1.origin, async (origin) => {
      await page.goto(`${origin}/panels/crew-in-space`);
      const crew = page.locator(panel("crew-in-space"));
      await expect(crew).toHaveAttribute("data-state", "ready");
      await expect(crew).not.toContainText("people aboard");
      await expect(crew.getByRole("alert")).toContainText("HTTP 503");
      await expect(crew).toContainText("Names (10 listed by Launch Library 2)");
      await expect(crew).toContainText("Jessica Watkins (NASA)");
    });
  } finally {
    await upstream1.close();
  }

  // Case 2: stations succeeds, astronauts fails -> station counts shown with inline names error
  const upstream2 = await startMockUpstream();
  upstream2.reply("/ll2/", (url) => {
    if (url.pathname.endsWith("/space_stations/")) return json(activeStationsFixture);
    if (url.pathname.endsWith("/astronauts/")) return json({}, 503);
    return json(ll2Page([]));
  });
  try {
    await withNextApp(upstream2.origin, async (origin) => {
      await page.goto(`${origin}/panels/crew-in-space`);
      const crew = page.locator(panel("crew-in-space"));
      await expect(crew).toHaveAttribute("data-state", "ready");
      await expect(crew).toContainText("13 people aboard two stations");
      await expect(crew).toContainText("International Space Station");
      await expect(crew.getByRole("alert")).toContainText("HTTP 503");
    });
  } finally {
    await upstream2.close();
  }
});
