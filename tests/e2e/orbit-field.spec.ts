import { expect } from "@playwright/test";
import { gpHeader, gpRow } from "../fixtures/celestrak/gp";
import { test } from "./support/fixtures";

function elements(objects: { id: number; name: string; epoch?: number; meanMotion?: number }[]) {
  return [gpHeader, ...objects.map(({ id, name, epoch = 0, meanMotion = 15.5 }) =>
    gpRow(name, id, new Date(Date.now() + epoch).toISOString().slice(0, -1), String(meanMotion)))].join("\n");
}

const day = 86_400_000;
const stations = [{ id: 25544, name: "ISS (ZARYA)" }, { id: 101512, name: "SHENZHOU-24", epoch: 2 * day + 3_600_000 }];
const visual = [{ id: 20580, name: "HST" }];
const panel = '[data-panel="orbit-field"]';

test("draws the stations and brightest sets on the 3D globe", async ({ app, page }) => {
  app.upstream.reply("/celestrak/", (url) => ({
    body: elements(url.searchParams.get("GROUP") === "stations" ? stations : visual),
  }));
  await page.goto(`${app.url}/consoles/orbit`);
  const field = page.locator(panel);
  await expect(field).toHaveAttribute("data-state", "ready");
  await expect(field.locator("canvas")).toBeVisible();
  await expect(field.getByRole("button", { name: "Stations 2" })).toBeVisible();
  await expect(field.getByRole("button", { name: "Brightest 1" })).toBeVisible();
});

test("pauses a rejected active set and leaves the other sets usable across reloads", async ({ app, page }) => {
  app.upstream.reply("/celestrak/", (url) => {
    if (url.searchParams.get("GROUP") === "active") return { status: 403, body: "Rejected" };
    return { body: elements(url.searchParams.get("GROUP") === "stations" ? stations : visual) };
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${app.url}/consoles/orbit`);
  const field = page.locator(panel);
  await expect(field).toHaveAttribute("data-state", "ready");
  await expect(field.getByText(/CelesTrak paused our access \(HTTP 403\)\. Next attempt after/)).toBeVisible();
  await expect(field.getByRole("button", { name: "Retry Active satellites" })).toBeDisabled();
  await expect(field.getByRole("button", { name: "Stations 2" })).toBeVisible();
  await page.reload();
  await expect(field.getByRole("button", { name: "Retry Active satellites" })).toBeDisabled();
  expect(app.upstream.requests("/celestrak/").filter(({ url }) => url.searchParams.get("GROUP") === "active")).toHaveLength(1);
});

test("labels old elements and counts failed positions", async ({ app, page }) => {
  app.upstream.reply("/celestrak/", (url) => ({
    body: elements(url.searchParams.get("GROUP") === "cosmos-2251-debris"
      ? [{ id: 40001, name: "COSMOS 2251 DEB", epoch: -5 * day, meanMotion: 14 }]
      : url.searchParams.get("GROUP") === "stations"
        ? [...stations, { id: 111, name: "DECAYED FIXTURE", meanMotion: 24 }]
        : visual),
  }));
  await page.goto(`${app.url}/consoles/orbit`);
  const field = page.locator(panel);
  await expect(page.getByText("Propagation failed: 1")).toBeVisible();
  await field.getByRole("button", { name: "Cosmos 2251 debris", exact: true }).click();
  await expect(field.getByText("Elements 3+ days old: positions may be off by tens of km")).toBeVisible();
});
