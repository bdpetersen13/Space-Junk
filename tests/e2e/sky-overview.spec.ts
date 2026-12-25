import { expect } from "@playwright/test";
import { gpFixture } from "../fixtures/celestrak/gp";
import { test } from "./support/fixtures";
import { celestrakReply } from "./support/sources";

const tileSelector = '[data-panel="overview-tile-sky"]:not([data-state="loading"]):visible';

test("renders the location-free Sky Overview tile, preserves query params into /consoles/sky, and enhances client-side when a location is remembered without sending coordinates", async ({
  app,
  page,
}) => {
  app.upstream.reply("/celestrak/", (url) =>
    url.searchParams.get("GROUP") === "stations" ? { body: gpFixture() } : celestrakReply(url),
  );

  const capturedRequests: string[] = [];
  page.on("request", (req) => {
    capturedRequests.push(`${req.url()} ${JSON.stringify(req.headers())} ${req.postData() ?? ""}`);
  });

  await page.goto(`${app.url}/?apod=2026-12-05`);

  const tile = page.locator(tileSelector);
  await expect(tile).toHaveAttribute("data-state", "ready");
  await expect(tile).toContainText(/%\s*lit/);
  await expect(tile).toContainText("Set your location to see tonight's passes ›");

  await tile.click();
  await expect(page).toHaveURL(/\/consoles\/sky\?apod=2026-12-05$/);
  await expect(page.getByRole("link", { name: "Sky", exact: true })).toHaveAttribute(
    "aria-current",
    "page",
  );

  // Remember Denver on this device, then return to Overview `/`
  await page.getByLabel("Remember on this device").check();
  await page
    .locator('[data-panel="sky-location"]')
    .getByRole("button", { name: "Enter coordinates" })
    .click();
  await page.getByLabel("Latitude").fill("39.74");
  await page.getByLabel("Longitude").fill("-104.99");
  await page.getByRole("button", { name: "Apply coordinates" }).click();

  await page.goto(`${app.url}/?apod=2026-12-05`);
  const enhancedTile = page.locator(tileSelector);
  await expect(enhancedTile.locator('[data-sky-tile-line="enhanced"]')).toContainText(
    /Next ISS pass:/,
  );

  for (const entry of capturedRequests) {
    expect(entry).not.toContain("39.74");
    expect(entry).not.toContain("-104.99");
    expect(entry).not.toContain("104.99");
  }
});
