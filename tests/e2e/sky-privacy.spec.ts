import { expect } from "@playwright/test";
import { gpFixture } from "../fixtures/celestrak/gp";
import { test } from "./support/fixtures";
import { celestrakReply } from "./support/sources";

const FORBIDDEN_STRINGS = ["39.74", "-104.99", "104.99", "39.7", "-105.0"] as const;

test("AC-SKY-01 & AC-SKY-02: never calls geolocation before click and sends zero coordinates in requests over 60 s on /consoles/sky and /", async ({
  app,
  page,
}) => {
  test.setTimeout(120_000);

  app.upstream.reply("/celestrak/", (url) =>
    url.searchParams.get("GROUP") === "stations" ? { body: gpFixture() } : celestrakReply(url),
  );

  await page.addInitScript(() => {
    const win = window as Window & { __geoCalls?: number };
    win.__geoCalls = 0;
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition(success: PositionCallback) {
          win.__geoCalls = (win.__geoCalls ?? 0) + 1;
          success({
            coords: {
              latitude: 39.7392,
              longitude: -104.9903,
              accuracy: 100,
              altitude: null,
              altitudeAccuracy: null,
              heading: null,
              speed: null,
              toJSON: () => ({}),
            },
            timestamp: Date.now(),
            toJSON: () => ({}),
          });
        },
        watchPosition: () => 0,
        clearWatch: () => {},
      },
    });
  });

  const capturedPayloads: string[] = [];
  page.on("request", (req) => {
    const headersText = JSON.stringify(req.headers());
    const bodyText = req.postData() ?? "";
    capturedPayloads.push(`${req.method()} ${req.url()} ${headersText} ${bodyText}`);
  });

  await page.goto(`${app.url}/consoles/sky`);

  // AC-SKY-02: getCurrentPosition was NOT called on load
  expect(
    await page.evaluate(() => (window as Window & { __geoCalls?: number }).__geoCalls ?? 0),
  ).toBe(0);

  // Check Remember on this device and enter manual coordinates 39.74, -104.99
  await page.getByLabel("Remember on this device").check();
  await page
    .locator('[data-panel="sky-location"]')
    .getByRole("button", { name: "Enter coordinates" })
    .click();
  await page.getByLabel("Latitude").fill("39.74");
  await page.getByLabel("Longitude").fill("-104.99");
  await page.getByRole("button", { name: "Apply coordinates" }).click();

  await expect(page.locator('[data-panel="sky-location"]')).toContainText("39.74° N, 104.99° W");

  // Title and URL never contain coordinates
  expect(await page.title()).not.toMatch(/39\.7|104\.99|105\.0/);
  expect(page.url()).not.toMatch(/39\.7|104\.99|105\.0/);

  // Wait 62 seconds on /consoles/sky (covers two 30-second dashboard refreshes)
  await page.waitForTimeout(62_000);

  expect(await page.title()).not.toMatch(/39\.7|104\.99|105\.0/);
  expect(page.url()).not.toMatch(/39\.7|104\.99|105\.0/);

  // Also navigate to Overview `/` with remembered location in localStorage
  await page.goto(`${app.url}/`);
  await expect(page.locator('[data-panel="overview-tile-sky"]:visible')).toBeVisible();
  expect(await page.title()).not.toMatch(/39\.7|104\.99|105\.0/);
  expect(page.url()).not.toMatch(/39\.7|104\.99|105\.0/);

  // Wait a moment for client tile pass computation fetches (/api/orbit/elements/stations)
  await page.waitForTimeout(2_000);

  for (const entry of capturedPayloads) {
    for (const forbidden of FORBIDDEN_STRINGS) {
      expect(entry).not.toContain(forbidden);
    }
  }
});
