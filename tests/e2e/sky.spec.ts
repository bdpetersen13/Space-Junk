import { expect } from "@playwright/test";
import { gpFixture, gpHeader, gpRow } from "../fixtures/celestrak/gp";
import { test } from "./support/fixtures";
import { startMockUpstream } from "./support/mock-upstream";
import { withNextApp } from "./support/next-app";
import { celestrakReply, json, swpcReply } from "./support/sources";

const panel = (id: string) => `[data-panel="${id}"]:not([data-state="loading"]):visible`;

test("AC-SKY-03 & AC-SKY-06: renders location-free calendar rows initially, keeps denied geolocation out of error state, supports city combobox, and honors opt-in Remember/Forget", async ({
  app,
  page,
}) => {
  app.upstream.reply("/celestrak/", (url) =>
    url.searchParams.get("GROUP") === "stations" ? { body: gpFixture() } : celestrakReply(url),
  );

  await page.addInitScript(() => {
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition(_success: PositionCallback, error?: PositionErrorCallback) {
          error?.({
            code: 1,
            message: "User denied Geolocation",
            PERMISSION_DENIED: 1,
            POSITION_UNAVAILABLE: 2,
            TIMEOUT: 3,
          });
        },
        watchPosition: () => 0,
        clearWatch: () => {},
      },
    });
  });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${app.url}/consoles/sky`);

  // Attribution footer credits
  await expect(page.locator("main footer")).toContainText(
    "Positions computed in your browser with satellite.js and astronomy-engine",
  );
  await expect(page.locator("main footer")).toContainText("City list: Natural Earth (public domain)");

  // Initial location-free state: calendar is ready with Moon phases and Quadrantids; aurora shows global peak
  await expect(page.locator(panel("sky-location"))).toHaveAttribute("data-state", "empty");
  await expect(page.locator(panel("sky-tonight"))).toHaveAttribute("data-state", "empty");
  await expect(page.locator(panel("sky-calendar"))).toHaveAttribute("data-state", "ready");
  await expect(page.locator(panel("sky-calendar"))).toContainText(/Moon|Quarter/);
  await expect(page.locator(panel("sky-aurora"))).toHaveAttribute("data-state", "ready");
  await expect(page.locator(panel("sky-aurora"))).toContainText("21%");
  await expect(page.locator(panel("sky-aurora"))).toContainText(
    "Set your location for a local estimate.",
  );

  // Privacy modal opens and closes with Escape
  await page.getByRole("button", { name: "How we handle location" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("never sent to Space Junk's servers");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);

  // AC-SKY-03: Denied geolocation shows inline status message, zero panels in data-state="error"
  await page.locator(panel("sky-location")).getByRole("button", { name: "Use my location" }).click();
  await expect(page.locator(panel("sky-location"))).toContainText(
    "Location permission was denied. Pick a city or enter coordinates instead.",
  );
  await expect(page.locator('[data-state="error"]')).toHaveCount(0);

  // City combobox loads dynamically and sets Denver without Remember checked
  await page.locator(panel("sky-location")).getByRole("button", { name: "Pick a city" }).click();
  const combobox = page.getByRole("combobox");
  await combobox.fill("Denver");
  await expect(page.getByRole("option", { name: /Denver, United States/ })).toBeVisible();
  await page.keyboard.press("Enter");

  await expect(page.locator(panel("sky-location"))).toHaveAttribute("data-state", "ready");
  await expect(page.locator(panel("sky-location"))).toContainText(
    "Showing the sky for 39.74° N, 104.99° W (Denver, United States)",
  );
  expect(
    await page.evaluate(() => window.localStorage.getItem("spacejunk.sky.location")),
  ).toBeNull();

  // AC-SKY-06: Reload without Remember clears location
  await page.reload();
  await expect(page.locator(panel("sky-location"))).toHaveAttribute("data-state", "empty");

  // Check Remember, select Denver, reload -> restored; click Forget -> storage key removed
  await page.getByLabel("Remember on this device").check();
  await page.locator(panel("sky-location")).getByRole("button", { name: "Pick a city" }).click();
  await page.getByRole("combobox").fill("Denver");
  await expect(page.getByRole("option", { name: /Denver, United States/ })).toBeVisible();
  await page.keyboard.press("Enter");
  expect(
    await page.evaluate(() => window.localStorage.getItem("spacejunk.sky.location")),
  ).not.toBeNull();

  await page.reload();
  await expect(page.locator(panel("sky-location"))).toHaveAttribute("data-state", "ready");
  await expect(page.locator(panel("sky-location"))).toContainText("Denver, United States");

  await page.getByRole("button", { name: "Forget" }).click();
  await expect(page.locator(panel("sky-location"))).toHaveAttribute("data-state", "empty");
  expect(
    await page.evaluate(() => window.localStorage.getItem("spacejunk.sky.location")),
  ).toBeNull();
});

test("AC-SKY-04, AC-SKY-05, visible passes worker, overhead dome, and local aurora lookup", async ({
  app,
  page,
}) => {
  app.upstream.reply("/celestrak/", (url) =>
    url.searchParams.get("GROUP") === "stations" ? { body: gpFixture() } : celestrakReply(url),
  );

  await page.goto(`${app.url}/consoles/sky`);

  // AC-SKY-04: 78.22° N, 15.65° E in mid-December -> polar night ("The Sun doesn't rise today")
  await page.locator(panel("sky-location")).getByRole("button", { name: "Enter coordinates" }).click();
  await page.getByLabel("Latitude").fill("78.22");
  await page.getByLabel("Longitude").fill("15.65");
  await page.getByRole("button", { name: "Apply coordinates" }).click();

  const tonight = page.locator(panel("sky-tonight"));
  await expect(tonight).toHaveAttribute("data-state", "ready");
  await expect(tonight).toContainText("The Sun doesn't rise today");
  await expect(page.locator('[data-state="error"]')).toHaveCount(0);

  // Switch to 65° N, 10° E -> Aurora shows "< 3%" at location and "15%" within 5° north
  await page.getByRole("button", { name: "Change" }).click();
  await page.locator(panel("sky-location")).getByRole("button", { name: "Enter coordinates" }).click();
  await page.getByLabel("Latitude").fill("65");
  await page.getByLabel("Longitude").fill("10");
  await page.getByRole("button", { name: "Apply coordinates" }).click();

  const aurora = page.locator(panel("sky-aurora"));
  await expect(aurora).toHaveAttribute("data-state", "ready");
  await expect(aurora).toContainText("< 3%");
  await expect(aurora).toContainText("Within 5° north");
  await expect(aurora).toContainText("15%");
  await expect(aurora).toContainText("Space Junk guidance");

  // Switch to Denver (39.74, -104.99) -> Visible passes computed in worker, overhead dome ready
  await page.getByRole("button", { name: "Change" }).click();
  await page.locator(panel("sky-location")).getByRole("button", { name: "Enter coordinates" }).click();
  await page.getByLabel("Latitude").fill("39.74");
  await page.getByLabel("Longitude").fill("-104.99");
  await page.getByRole("button", { name: "Apply coordinates" }).click();

  const passes = page.locator(panel("sky-passes"));
  await expect(passes).toHaveAttribute("data-state", "ready");
  await expect(passes).toContainText("Next pass in");
  await expect(passes).toContainText("ISS (ZARYA)");

  // Expand first pass row to view dome arc sketch
  await passes.locator("tbody tr th button").first().click();
  await expect(passes).toContainText("Culminates:");

  const overhead = page.locator(panel("sky-overhead"));
  await expect(overhead).toHaveAttribute("data-state", "ready");
});

test("handles stale orbital elements (> 3 days), zero-satellites overhead ready state, quiet OVATION empty grid, and OVATION HTTP error", async ({
  page,
}) => {
  // 5-day-old epoch -> excluded as stale; empty OVATION cells (< 3) -> empty aurora
  const staleEpoch = new Date(Date.now() - 5 * 86_400_000).toISOString().slice(0, -1);
  const upstream1 = await startMockUpstream();
  upstream1.reply("/celestrak/", (url) =>
    url.searchParams.get("GROUP") === "stations"
      ? { body: [gpHeader, gpRow("ISS (ZARYA)", 25544, staleEpoch)].join("\n") }
      : celestrakReply(url),
  );
  upstream1.reply("/swpc/", (url) => {
    if (url.pathname.endsWith("json/ovation_aurora_latest.json")) {
      const now = new Date().toISOString();
      return json({
        "Observation Time": now,
        "Forecast Time": now,
        "Data Format": "[Longitude, Latitude, Aurora]",
        type: "MultiPoint",
        coordinates: [[10, 60, 1]],
      });
    }
    return swpcReply(url);
  });

  try {
    await withNextApp(upstream1.origin, async (origin) => {
      await page.goto(`${origin}/consoles/sky`);
      await page
        .locator(panel("sky-location"))
        .getByRole("button", { name: "Enter coordinates" })
        .click();
      await page.getByLabel("Latitude").fill("39.74");
      await page.getByLabel("Longitude").fill("-104.99");
      await page.getByRole("button", { name: "Apply coordinates" }).click();

      const passes = page.locator(panel("sky-passes"));
      await expect(passes).toHaveAttribute("data-state", "empty");
      await expect(passes).toContainText(/Orbital data is \d+ days old/);
      await expect(passes).toContainText("No visible passes in the next 72 hours from here.");

      const overhead = page.locator(panel("sky-overhead"));
      await expect(overhead).toHaveAttribute("data-state", "ready");
      await expect(overhead).toContainText(
        "No tracked satellites above your horizon right now.",
      );

      const aurora = page.locator(panel("sky-aurora"));
      await expect(aurora).toHaveAttribute("data-state", "empty");
      await expect(aurora).toContainText("Aurora activity is low right now.");
    });
  } finally {
    await upstream1.close();
  }

  // OVATION HTTP 503 -> error state in sky-aurora
  const upstream2 = await startMockUpstream();
  upstream2.reply("/swpc/", (url) =>
    url.pathname.endsWith("json/ovation_aurora_latest.json") ? json({}, 503) : swpcReply(url),
  );
  try {
    await withNextApp(upstream2.origin, async (origin) => {
      await page.goto(`${origin}/panels/sky-aurora`);
      const aurora = page.locator(panel("sky-aurora"));
      await expect(aurora).toHaveAttribute("data-state", "error");
      await expect(aurora.getByRole("alert")).toContainText("HTTP 503");
    });
  } finally {
    await upstream2.close();
  }
});
