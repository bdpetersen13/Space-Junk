import { expect } from "@playwright/test";
import {
  dsnAc01FeedXml,
  dsnConfigFixtureXml,
  dsnJunoFeedXml,
  horizonsNoEphemerisResponse,
  makeHorizonsResponse,
  marsCuriosityFixture,
  marsPerseveranceFixture,
  tapMethodsFixture,
  tapTotalFixture,
  tapVotableErrorXml,
  tapYearsFixture,
} from "../fixtures/deep-space/example";
import { test } from "./support/fixtures";
import { startMockUpstream } from "./support/mock-upstream";
import { withNextApp } from "./support/next-app";
import { json } from "./support/sources";

const panel = (id: string) => `[data-panel="${id}"]:not([data-state="loading"]):visible`;
const xml = (body: string, status = 200) => ({ body, status, headers: { "Content-Type": "application/xml" } });

test("renders Deep Space console panels, AC-DSP-01 placeholders, AC-DSP-02 no -1 ranges, AC-DSP-04 light-day badge, Mars lightbox, and Exoplanets", async ({ app, page }) => {
  app.upstream.reply("/dsn-feed/", xml(dsnAc01FeedXml));
  app.upstream.reply("/dsn-config/", xml(dsnConfigFixtureXml));
  app.upstream.reply("/horizons/", (url) => json(makeHorizonsResponse(url.searchParams.get("COMMAND") ?? "-31")));
  app.upstream.reply("/mars-raw/", (url) =>
    url.searchParams.get("category") === "mars2020"
      ? json(marsPerseveranceFixture)
      : json(marsCuriosityFixture),
  );
  app.upstream.reply("/exoplanets/", (url) => {
    const q = (url.searchParams.get("query") ?? "").toLowerCase();
    if (q.includes("discoverymethod")) return json(tapMethodsFixture);
    if (q.includes("disc_year")) return json(tapYearsFixture);
    return json(tapTotalFixture);
  });

  await page.route("https://www.nasa.gov/wp-content/uploads/**", (route) =>
    route.fulfill({ path: "public/assets/mission-patches/observatory-spotlight.webp", contentType: "image/webp" }),
  );
  await page.route("https://mars.nasa.gov/**", (route) =>
    route.fulfill({ path: "public/assets/mission-patches/deep-space.webp", contentType: "image/webp" }),
  );

  await page.goto(`${app.url}/consoles/deep-space`);

  // AC-DSP-01 & AC-DSP-02: DSN Now
  const dsn = page.locator(panel("dsn-now"));
  await expect(dsn).toHaveAttribute("data-state", "ready");
  await expect(dsn).toContainText("Tracking 2 spacecraft right now");
  await expect(dsn).toContainText("James Webb Space Telescope");
  await expect(dsn).toContainText("↓ Downlink");
  await expect(dsn).toContainText("K-band");
  await expect(dsn).toContainText("28 Mbps");
  await expect(dsn).toContainText("40 kbps");
  await expect(dsn).toContainText("↑ Uplink");
  await expect(dsn).toContainText("carrier");
  await expect(dsn).toContainText("Engineering Upgrades (no spacecraft)");
  await expect(dsn).toContainText("System Integration Testing (no spacecraft)");
  await expect(dsn).toContainText("Idle");
  await expect(dsn).not.toContainText("-1 s");
  await expect(dsn).not.toContainText(/(?:^|\s)[−-]1\b/);
  await expect(dsn).not.toContainText("−1");

  // Click dish row to inspect pointing and activity
  await dsn.locator("summary").filter({ hasText: "James Webb Space Telescope" }).click();
  await expect(dsn).toContainText("az 133° · el 58°");

  // AC-DSP-04: Voyager 1 at 173.478 au shows 24 h 3 min and Beyond one light-day
  const distances = page.locator(panel("deep-space-distances"));
  await expect(distances).toHaveAttribute("data-state", "ready");
  const voyagerRow = distances.getByRole("row").filter({ hasText: "Voyager 1" });
  await expect(voyagerRow).toContainText("173.48 au");
  await expect(voyagerRow).toContainText("24 h 3 min");
  await expect(voyagerRow).toContainText("Beyond one light-day");
  await expect(voyagerRow).toContainText("receding 12.1 km/s");
  await page.setViewportSize({ width: 1440, height: 900 });
  const table = distances.getByRole("table");
  expect(await table.evaluate((element) => element.scrollWidth - element.parentElement!.clientWidth)).toBeLessThanOrEqual(0);

  // Mars Today lightbox & keyboard controls
  const mars = page.locator(panel("deep-space-mars"));
  await expect(mars).toHaveAttribute("data-state", "ready");
  await expect(mars).toContainText("Raw images: unprocessed and uncalibrated, as received from Mars.");
  await expect(mars).toContainText("Sol 2,073 · latest received");
  await expect(mars).toContainText("Sol 5,108 · latest received");
  await expect(mars).not.toContainText("live");

  await mars.getByRole("button", { name: /Perseverance NAVCAM_LEFT/ }).click();
  const dialog = page.getByRole("dialog", { name: /Perseverance raw image/ });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("Credit: NASA/JPL-Caltech");
  await expect(dialog).toContainText("1 / 2");
  await page.keyboard.press("ArrowRight");
  await expect(dialog).toContainText("SHERLOC_WATSON");
  await expect(dialog).toContainText("2 / 2");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);

  // Exoplanet census
  const exo = page.locator(panel("deep-space-exoplanets"));
  await expect(exo).toHaveAttribute("data-state", "ready");
  await expect(exo).toContainText("6,488");
  await expect(exo).toContainText("confirmed exoplanets");
  await expect(exo).toContainText("Discovered in 2026 so far: 399 (2025: 246 · 2024: 260)");
  await expect(exo).toContainText("Transit");
  await expect(exo).toContainText("4,803");
  await expect(exo).toContainText("Radial Velocity");
  await expect(exo).toContainText("1,207");
});

test("AC-DSP-03 case-insensitive spacecraft names, config-only fallback, and DSN HTTP/schema failures", async ({ page }) => {
  // Case 1: JNO -> jno -> Juno
  const upstream1 = await startMockUpstream();
  upstream1.reply("/dsn-feed/", xml(dsnJunoFeedXml));
  upstream1.reply("/dsn-config/", xml(dsnConfigFixtureXml));
  try {
    await withNextApp(upstream1.origin, async (origin) => {
      await page.goto(`${origin}/panels/dsn-now`);
      const dsn = page.locator(panel("dsn-now"));
      await expect(dsn).toHaveAttribute("data-state", "ready");
      await expect(dsn).toContainText("Juno");
    });
  } finally {
    await upstream1.close();
  }

  // Case 2: Config fails alone -> ready with raw code JNO and note
  const upstream2 = await startMockUpstream();
  upstream2.reply("/dsn-feed/", xml(dsnJunoFeedXml));
  upstream2.reply("/dsn-config/", xml("Unavailable", 503));
  try {
    await withNextApp(upstream2.origin, async (origin) => {
      await page.goto(`${origin}/panels/dsn-now`);
      const dsn = page.locator(panel("dsn-now"));
      await expect(dsn).toHaveAttribute("data-state", "ready");
      await expect(dsn).toContainText("JNO");
      await expect(dsn).toContainText("Spacecraft names unavailable");
    });
  } finally {
    await upstream2.close();
  }

  // Case 3: Feed HTTP 503 -> error with NASA DSN Now link
  const upstream3 = await startMockUpstream();
  upstream3.reply("/dsn-feed/", xml("Maintenance", 503));
  try {
    await withNextApp(upstream3.origin, async (origin) => {
      await page.goto(`${origin}/panels/dsn-now`);
      const dsn = page.locator(panel("dsn-now"));
      await expect(dsn).toHaveAttribute("data-state", "error");
      await expect(dsn.getByRole("alert")).toContainText("DSN Now feed unavailable (HTTP 503).");
      await expect(dsn.getByRole("link", { name: /Open NASA DSN Now/ })).toHaveAttribute(
        "href",
        "https://eyes.nasa.gov/apps/dsn-now/dsn.html",
      );
    });
  } finally {
    await upstream3.close();
  }
});

test("AC-DSP-04 omits light-day badge at 172.0 au and isolates per-spacecraft Horizons errors", async ({ app, page }) => {
  app.upstream.reply("/horizons/", (url) => {
    const command = (url.searchParams.get("COMMAND") ?? "").replace(/^'|'$/g, "");
    if (command === "-31") return json(makeHorizonsResponse("-31", 172.0, 12.0));
    if (command === "-61") return json(horizonsNoEphemerisResponse);
    return json(makeHorizonsResponse(command));
  });

  await page.goto(`${app.url}/panels/deep-space-distances`);
  const distances = page.locator(panel("deep-space-distances"));
  await expect(distances).toHaveAttribute("data-state", "ready");

  const voyager1Row = distances.getByRole("row").filter({ hasText: "Voyager 1" });
  await expect(voyager1Row).toContainText("172.00 au");
  await expect(voyager1Row).not.toContainText("Beyond one light-day");

  const junoRow = distances.getByRole("row").filter({ hasText: "Juno" });
  await expect(junoRow).toContainText("Unavailable");
});

test("AC-DSP-05: Spotlight 404 image degrades cleanly to a text card with APOD cross-link and keyboard navigation", async ({ app, page }) => {
  await page.route("https://www.nasa.gov/wp-content/uploads/**", (route) => {
    if (route.request().url().includes("carina-crop.jpg")) {
      return route.fulfill({ status: 404, body: "Not Found" });
    }
    return route.fulfill({
      path: "public/assets/mission-patches/observatory-spotlight.webp",
      contentType: "image/webp",
    });
  });

  await page.goto(`${app.url}/panels/deep-space-spotlight`);
  const spotlight = page.locator(panel("deep-space-spotlight"));
  await expect(spotlight).toHaveAttribute("data-state", "ready");
  await expect(spotlight).toContainText("First light");
  await expect(spotlight).toContainText("Roman's first images (collage)");

  // Keyboard ArrowRight moves to Carina Nebula Complex (which returned 404)
  const firstTab = spotlight.getByRole("tab", { name: "Roman's first images (collage)" });
  await firstTab.focus();
  await page.keyboard.press("ArrowRight");

  const stage = spotlight.locator('[data-slide-id="roman-carina"]');
  await expect(stage).toHaveAttribute("data-media-state", "fallback");
  await expect(stage.locator("img")).toHaveCount(0);
  await expect(spotlight).toContainText("Carina Nebula Complex");
  await expect(spotlight).toContainText("Joseph DePasquale (STScI)");
  await expect(spotlight.getByRole("link", { name: /Read NASA's article/ }).first()).toHaveAttribute(
    "href",
    /nasas-roman-sees-stellar-melting-pot-in-carina-nebula-complex/,
  );
  await expect(spotlight.getByRole("link", { name: /Featured on APOD/ })).toHaveAttribute(
    "href",
    "/panels/apod?apod=2026-12-08",
  );
});

test("isolates per-rover Mars states and reports Exoplanet TAP VOTable errors as schema failures", async ({ page }) => {
  const upstream = await startMockUpstream();
  upstream.reply("/mars-raw/", (url) =>
    url.searchParams.get("category") === "mars2020"
      ? json({ images: [] })
      : json({}, 503),
  );
  upstream.reply("/exoplanets/", {
    body: tapVotableErrorXml,
    status: 400,
    headers: { "Content-Type": "text/xml" },
  });

  try {
    await withNextApp(upstream.origin, async (origin) => {
      await page.goto(`${origin}/consoles/deep-space`);

      const mars = page.locator(panel("deep-space-mars"));
      await expect(mars).toContainText("No raw images received recently for Perseverance.");
      await expect(mars.getByRole("alert")).toContainText("NASA Curiosity raw images returned HTTP 503.");

      const exo = page.locator(panel("deep-space-exoplanets"));
      await expect(exo).toHaveAttribute("data-state", "error");
      await expect(exo.locator('[data-error-kind="schema"]')).toBeVisible();
      await expect(exo.getByRole("alert")).toContainText("ORA-00904");
    });
  } finally {
    await upstream.close();
  }
});
