import { expect } from "@playwright/test";
import { gpFixture } from "../fixtures/celestrak/gp";
import { socratesFixture } from "../fixtures/celestrak/socrates";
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
import { json, swpcReply } from "./support/sources";

function ll2ReadyReply(nowMs = Date.now()) {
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

test("AC-OVR-03: estimated Kp 5.33 with official G0 and no watch hides the alert strip while labeling the Sun tile", async ({
  app,
  page,
}) => {
  const nowIso = new Date(Date.now() - 120_000).toISOString().slice(0, -1);
  app.upstream.reply("/swpc/", (url) => {
    if (url.pathname.endsWith("planetary_k_index_1m.json")) {
      return json([{ estimated_kp: 5.33, kp_index: 5, kp: "5P", time_tag: nowIso }]);
    }
    if (url.pathname.endsWith("products/alerts.json")) {
      return json([]);
    }
    return swpcReply(url);
  });

  await page.goto(app.url);

  await expect(page.locator('[data-panel="overview-alerts"]')).toHaveCount(0);
  const sunTile = page.locator('[data-panel="overview-tile-sun"]:visible');
  await expect(sunTile).toHaveAttribute("data-state", "ready");
  await expect(sunTile).toContainText("Kp 5.33 · Storm (G1, est.)");
  await expect(sunTile).toContainText("G0");
});

test("renders up to 3 agency alerts with +N more overflow and per-session in-memory collapse", async ({
  app,
  page,
}) => {
  const now = Date.now();
  app.upstream.reply("/gdacs/", json({
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        geometry: { type: "Point", coordinates: [27.1, 38.4] },
        properties: {
          eventid: 77,
          eventtype: "EQ",
          name: "Aegean Sea earthquake",
          alertlevel: "Red",
          iscurrent: "true",
          fromdate: new Date(now - 3_600_000).toISOString(),
          severitydata: { severitytext: "Magnitude 6.8M, Depth:10km" },
          url: { report: "https://www.gdacs.org/report.aspx?eventtype=EQ&eventid=77" },
        },
      },
    ],
  }));

  app.upstream.reply("/usgs/", (url) => {
    if (url.pathname.endsWith("significant_month.geojson")) {
      return json({
        type: "FeatureCollection",
        metadata: { generated: now, count: 1, status: 200 },
        features: [
          {
            type: "Feature",
            id: "us-pager-red",
            geometry: { type: "Point", coordinates: [-71.5, -30.1, 22] },
            properties: {
              type: "earthquake",
              title: "M 7.1 - Offshore Coquimbo, Chile",
              mag: 7.1,
              magType: "mww",
              place: "Offshore Coquimbo, Chile",
              time: now - 1_800_000,
              alert: "red",
              tsunami: 1,
              felt: 310,
              url: "https://earthquake.usgs.gov/earthquakes/eventpage/us-pager-red",
            },
          },
        ],
      });
    }
    return json({
      type: "FeatureCollection",
      metadata: { generated: now, count: 0, status: 200 },
      features: [],
    });
  });

  app.upstream.reply("/nhc/", json({
    activeStorms: [
      {
        id: "al042026",
        name: "Francine",
        classification: "HU",
        intensity: 95,
        pressure: 968,
        latitudeNumeric: 26.4,
        longitudeNumeric: -90.8,
        lastUpdate: new Date(now - 2_400_000).toISOString(),
        publicAdvisory: { url: "https://www.nhc.noaa.gov/text/MIATCPAT4.shtml" },
      },
    ],
  }));

  app.upstream.reply("/swpc/", (url) => {
    if (url.pathname.endsWith("products/alerts.json")) {
      return json([
        {
          product_id: "WATA20",
          issue_datetime: new Date(now - 3_600_000)
            .toISOString()
            .slice(0, -1)
            .replace("T", " "),
          message:
            "Space Weather Message Code: WATA20\nSerial Number: 1\n\nWATCH: Geomagnetic Storm Category G1 Predicted",
        },
      ]);
    }
    return swpcReply(url);
  });

  await page.goto(app.url);

  const strip = page.locator('[data-panel="overview-alerts"]');
  await expect(strip).toBeVisible();
  await expect(strip).toHaveAttribute("role", "status");
  await expect(strip).toHaveAttribute("data-tone", "error");
  await expect(strip.locator("[data-alert-id]")).toHaveCount(3);
  await expect(strip.getByRole("button", { name: "+1 more alert" })).toBeVisible();

  await strip.getByRole("button", { name: "+1 more alert" }).click();
  await expect(strip.locator("[data-alert-id]")).toHaveCount(4);
  await expect(strip).toContainText("M 7.1 - Offshore Coquimbo, Chile · PAGER red");
  await expect(strip).toContainText("Aegean Sea earthquake · Magnitude 6.8M, Depth:10km");
  await expect(strip).toContainText("Francine: hurricane, 95 kt");
  await expect(strip).toContainText("WATCH: Geomagnetic Storm Category G1 Predicted");

  // Collapse one alert in memory; reload restores all 4 (no persistent storage).
  await strip.getByRole("button", { name: /Collapse USGS/i }).click();
  await expect(strip.locator("[data-alert-id]")).toHaveCount(3);
  await expect(strip.getByRole("button", { name: "Show 1 collapsed alert" })).toBeVisible();

  await page.reload();
  await expect(page.locator('[data-panel="overview-alerts"] [data-alert-id]')).toHaveCount(3);
  await expect(
    page.locator('[data-panel="overview-alerts"]').getByRole("button", { name: "+1 more alert" }),
  ).toBeVisible();
});

test("AC-OVR-04: timeline survives a JPL CAD failure, supports ArrowLeft/ArrowRight focus and filter chips, and avoids mobile overflow", async ({
  app,
  page,
}) => {
  const nowMs = Date.now();
  const eventsInWindow = {
    ...upcomingEventsFixture,
    results: [
      {
        ...upcomingEventsFixture.results[0],
        date: new Date(nowMs + 4 * 3_600_000).toISOString(),
      },
    ],
    count: 1,
  };

  app.upstream.reply("/ll2/", (url) => {
    if (url.pathname.endsWith("/events/upcoming/")) return json(eventsInWindow);
    return ll2ReadyReply(nowMs)(url);
  });
  app.upstream.reply("/jpl/", json({}, 503));

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(app.url);

  const timeline = page.locator('[data-panel="overview-timeline"]:visible');
  await expect(timeline).toHaveAttribute("data-state", "ready");
  await expect(timeline).toContainText("Starlink Group 15-21");
  await expect(timeline).toContainText("Crew-13 Crew Dragon Relocation");
  await expect(timeline.locator('[data-timeline-kind="moon"]')).not.toHaveCount(0);
  await expect(timeline).toContainText("Some sources unavailable: JPL CNEOS");

  // Keyboard navigation across timeline cards
  const cards = timeline.locator("[data-timeline-item]");
  const cardCount = await cards.count();
  expect(cardCount).toBeGreaterThanOrEqual(3);

  await cards.nth(0).focus();
  await expect(cards.nth(0)).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(cards.nth(1)).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(cards.nth(0)).toBeFocused();

  // Filter chips isolate Sky items and All restores
  await timeline.getByRole("button", { name: "Sky", exact: true }).click();
  await expect(timeline.locator('[data-timeline-kind="launch"]')).toHaveCount(0);
  await expect(timeline.locator('[data-timeline-kind="moon"]')).not.toHaveCount(0);

  await timeline.getByRole("button", { name: "All", exact: true }).click();
  await expect(timeline.locator('[data-timeline-kind="launch"]')).toHaveCount(1);

  // Mobile vertical layout without horizontal overflow
  await page.setViewportSize({ width: 375, height: 812 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
});

test("AC-OVR-05: wall mode honors reduced motion, replaces progress bar with Scene N of 8, steps through every scene, and continues past an erroring scene", async ({
  app,
  page,
}) => {
  app.upstream.reply("/swpc/", (url) =>
    url.pathname.endsWith("products/alerts.json") ? json([]) : swpcReply(url),
  );
  // Force Orbit's primary SOCRATES feed to error to verify wall mode shows error copy and advances
  app.upstream.reply("/celestrak/", (url) =>
    url.pathname.endsWith("/table-socrates.php")
      ? { status: 503, body: "Unavailable" }
      : { body: "OBJECT_NAME,OBJECT_ID\r\n", headers: { "Content-Type": "text/csv" } },
  );

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`${app.url}/wall`);

  const root = page.locator('[data-wall-root="true"]');
  await expect(root).toHaveAttribute("data-reduced-motion", "true");
  await expect(page.getByText("Space Junk · Wall mode")).toBeVisible();
  await expect(page.getByRole("progressbar")).toHaveCount(0);

  const counter = page.locator('[data-wall-scene-counter="true"]');
  await expect(counter).toHaveText("Scene 1 of 8");

  // Overview scene shows quiet state with all-quiet.png when no alerts qualify
  const overviewScene = page.locator('[data-wall-scene="overview"]');
  await expect(overviewScene).toBeVisible();
  await expect(overviewScene.locator('[data-wall-alerts="quiet"]')).toContainText(
    "No active alerts",
  );
  const transitionDuration = await overviewScene.evaluate(
    (el) => getComputedStyle(el).transitionDuration,
  );
  expect(transitionDuration === "0s" || transitionDuration === "0s, 0s").toBe(true);

  const expectedOrder = [
    "overview",
    "orbit",
    "earth",
    "sun",
    "near-earth",
    "deep-space",
    "launches-crew",
    "sky",
  ] as const;

  for (let index = 0; index < expectedOrder.length; index++) {
    const slug = expectedOrder[index]!;
    await expect(root).toHaveAttribute("data-active-scene", slug);
    await expect(counter).toHaveText(`Scene ${index + 1} of 8`);
    await expect(page.locator(`[data-wall-scene="${slug}"]`)).toBeVisible();

    if (slug === "orbit") {
      await expect(page.locator('[data-wall-scene="orbit"]')).toContainText(
        "Orbit unavailable",
      );
    }

    await page.keyboard.press("ArrowRight");
  }

  // Wrapped back to scene 1
  await expect(root).toHaveAttribute("data-active-scene", "overview");
  await expect(counter).toHaveText("Scene 1 of 8");

  // Space pauses and resumes
  await page.keyboard.press("Space");
  await expect(root).toHaveAttribute("data-paused", "true");
  await expect(page.getByText("Paused", { exact: true })).toBeVisible();
  await page.keyboard.press("Space");
  await expect(root).toHaveAttribute("data-paused", "false");

  // Query parameter filtering (?scenes=sun,sky&interval=20)
  await page.goto(`${app.url}/wall?scenes=sun,sky&interval=20`);
  await expect(counter).toHaveText("Scene 1 of 2");
  await expect(root).toHaveAttribute("data-active-scene", "sun");
  await page.keyboard.press("ArrowRight");
  await expect(counter).toHaveText("Scene 2 of 2");
  await expect(root).toHaveAttribute("data-active-scene", "sky");
});

test("wall mode advances one scene at a time when its timer runs out, and holds while paused", async ({
  app,
  page,
}) => {
  await page.clock.install();
  await page.goto(`${app.url}/wall?scenes=sun,sky,orbit&interval=20`);

  const root = page.locator('[data-wall-root="true"]');
  await expect(root).toHaveAttribute("data-active-scene", "sun");
  await expect(page.getByRole("progressbar")).toBeVisible();

  await page.clock.runFor(21_000);
  await expect(root).toHaveAttribute("data-active-scene", "sky");
  await page.clock.runFor(20_000);
  await expect(root).toHaveAttribute("data-active-scene", "orbit");

  await page.keyboard.press("Space");
  await expect(root).toHaveAttribute("data-paused", "true");
  await page.clock.runFor(40_000);
  await expect(root).toHaveAttribute("data-active-scene", "orbit");
});

test.describe("with a long time zone name", () => {
  // "GMT+5:30" makes the wall clock about as wide as it gets.
  test.use({ timezoneId: "Asia/Kolkata" });

  test("every wall scene fits an unattended 720p, laptop, or 1080p screen without scrolling", async ({ app, page }) => {
    app.upstream.reply("/ll2/", ll2ReadyReply());
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const viewport of [{ width: 1280, height: 720 }, { width: 1440, height: 900 }, { width: 1920, height: 1080 }]) {
      await page.setViewportSize(viewport);
      await page.goto(`${app.url}/wall`);
      await expect(page.locator('[data-wall-scene] [data-state="loading"]')).toHaveCount(0);
      await page.keyboard.press("Space");
      await expect(page.getByText("Paused", { exact: true })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(viewport.height);
      // The headline row must hug its text rather than push the data down the screen.
      const gap = await page.locator('[data-wall-scene="orbit"] > div').evaluate((card) => {
        const [header, next] = card.children;
        return next!.getBoundingClientRect().height + next!.getBoundingClientRect().top - header!.getBoundingClientRect().bottom;
      });
      expect(gap).toBeLessThan(120);
    }
  });
});

test("wall mode draws globes for Orbit and Earth, runs Orbit's only while it is on screen, and reuses cached elements", async ({ app, page }) => {
  test.setTimeout(90_000);
  app.upstream.reply("/celestrak/", (url) => url.pathname.endsWith("/table-socrates.php")
    ? { body: socratesFixture("ready"), headers: { "Content-Type": "text/html" } }
    : { body: gpFixture(), headers: { "Content-Type": "text/csv" } });
  await page.goto(`${app.url}/wall?scenes=orbit,earth&interval=300`);

  const orbit = page.locator('[data-wall-globe="orbit"]');
  const earth = page.locator('[data-wall-globe="earth"]');
  await expect(orbit).toHaveAttribute("data-globe-state", "ready", { timeout: 30_000 });
  await expect(orbit).toHaveAttribute("data-running", "true");
  await expect(orbit.locator("canvas").first()).toBeVisible();
  await expect(page.locator('[data-wall-scene="orbit"]')).toContainText("Stations 2");
  // The Earth globe waits for its first turn on screen.
  await expect(earth).toHaveCount(0);

  await page.keyboard.press("ArrowRight");
  await expect(orbit).toHaveAttribute("data-running", "false");
  await expect(earth).toHaveAttribute("data-globe-state", "ready", { timeout: 30_000 });
  await expect(earth.locator("canvas")).toBeVisible();

  await page.keyboard.press("ArrowRight");
  await expect(orbit).toHaveAttribute("data-running", "true");
  await expect(orbit).toHaveAttribute("data-globe-state", "ready");

  const sets = app.upstream.requests("/celestrak/").filter(({ url }) => url.pathname.endsWith("/gp.php"))
    .map(({ url }) => url.search);
  expect(new Set(sets).size).toBe(sets.length);
  expect(sets.filter((query) => query.includes("GROUP=active"))).toHaveLength(0);
});

test("wall Orbit globe names a feed failure and keeps the scene's numbers", async ({ app, page }) => {
  app.upstream.reply("/celestrak/", (url) => url.pathname.endsWith("/table-socrates.php")
    ? { body: socratesFixture("ready"), headers: { "Content-Type": "text/html" } }
    : { status: 503, body: "Unavailable" });
  await page.goto(`${app.url}/wall?scenes=orbit`);
  await expect(page.locator('[data-wall-globe="orbit"]')).toContainText("503", { timeout: 20_000 });
  await expect(page.locator('[data-wall-scene="orbit"]')).toContainText("16,954 active satellites");
});
