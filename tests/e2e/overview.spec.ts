import { expect } from "@playwright/test";
import { stubEarthImagery, test } from "./support/fixtures";
import { json } from "./support/sources";

const issRow = '[data-panel="overview-now"]:visible [data-now-row="iss"]';
const iss = '[data-panel="iss"]:not([data-state="loading"]):visible';

test("shares one ISS position across the Overview and tracker and hides unshipped consoles", async ({ app, page }) => {
  const date = "2026-12-05";
  app.upstream.reply("/iss/", json({ latitude: 18.42, longitude: -179.25 }));
  await stubEarthImagery(page);
  await page.goto(`${app.url}/?apod=${date}`);

  const row = page.locator(issRow);
  await expect(row).toHaveAttribute("data-state", "ready");
  const position = row.getByRole("link");
  await expect(position).toHaveAttribute("href", `/panels/iss?apod=${date}`);
  await expect(position).toContainText("18.42° N · 179.25° W");
  await expect(position.getByText("Live", { exact: true })).toBeVisible();
  await expect(page.locator(iss)).toHaveCount(0);
  expect(app.upstream.requests("/iss/")).toHaveLength(1);
  const summaries = page.getByRole("region", { name: "Console summaries" });
  await expect(summaries.locator('[data-panel^="overview-tile-"]:visible')).toHaveCount(7);
  await expect(summaries.locator('[data-panel="overview-tile-sun"]:visible')).toBeVisible();
  await expect(summaries.locator('[data-panel="overview-tile-orbit"]:visible')).toBeVisible();
  await expect(summaries.locator('[data-panel="overview-tile-earth"]:visible')).toBeVisible();
  await expect(summaries.locator('[data-panel="overview-tile-launches-crew"]:visible')).toBeVisible();
  await expect(summaries.locator('[data-panel="overview-tile-deep-space"]:visible')).toBeVisible();
  await expect(summaries.locator('[data-panel="overview-tile-near-earth"]:visible')).toBeVisible();
  await expect(summaries.locator('[data-panel="overview-tile-sky"]:visible')).toBeVisible();
  await expect(summaries.locator('[data-panel="overview-spotlight-teaser"]:visible')).toBeVisible();
  const nav = page.getByRole("navigation", { name: "Consoles" });
  await expect(nav.getByRole("link", { name: "Sun", exact: true })).toHaveAttribute("href", /\/consoles\/sun/);

  const footer = page.getByRole("contentinfo");
  for (const source of ["CelesTrak", "NASA APOD", "NASA/JPL CNEOS", "IMO Meteor Shower Calendar", "NOAA SWPC", "NASA EONET", "WhereTheISS.at", "USGS", "GDACS", "NOAA Global Monitoring Laboratory", "Launch Library 2", "NASA DSN Now", "JPL Horizons", "Roman Space Telescope", "NASA Blue Marble"]) {
    await expect(footer.getByRole("link", { name: source, exact: true })).toHaveAttribute("href", /^https:\/\//);
  }
  await footer.getByRole("link", { name: "How this works" }).click();
  await expect(page).toHaveURL(/#how-this-works$/);
  await expect(footer.getByRole("region", { name: "How this works" })).toContainText("every 30 seconds");
  await nav.getByRole("link", { name: "Orbit", exact: true }).click();
  await expect(page.locator(iss)).toHaveAttribute("data-state", "ready");
  expect(app.upstream.requests("/iss/")).toHaveLength(1);
});

test("reports ISS HTTP failure quietly in Now and keeps the tracker's error and Retry", async ({ app, page }) => {
  app.upstream.reply("/iss/", json({}, 500));
  await page.goto(app.url);

  const row = page.locator(issRow);
  await expect(row).toHaveAttribute("data-state", "error");
  await expect(row.getByText("ISS position unavailable")).toHaveAttribute("title", /HTTP 500/);
  await expect(row.getByRole("alert")).toHaveCount(0);
  await page.getByRole("navigation", { name: "Consoles" }).getByRole("link", { name: "Orbit", exact: true }).click();
  const tracker = page.locator(iss);
  await expect(tracker).toHaveAttribute("data-state", "error");
  await expect(tracker.getByRole("alert")).toContainText("HTTP 500");
  await expect(tracker.getByRole("button", { name: "Retry" })).toBeEnabled();
  expect(app.upstream.requests("/iss/")).toHaveLength(1);
});

test("keeps a valid no-position response distinct from an upstream failure", async ({ app, page }) => {
  await page.goto(app.url);
  const row = page.locator(issRow);
  await expect(row).toHaveAttribute("data-state", "empty");
  await expect(row.getByText("No ISS position")).toBeVisible();
  await expect(row.locator("[data-error-kind]")).toHaveCount(0);
  await page.getByRole("navigation", { name: "Consoles" }).getByRole("link", { name: "Orbit", exact: true }).click();
  await expect(page.locator(iss)).toHaveAttribute("data-state", "empty");
});
