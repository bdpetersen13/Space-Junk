import { readFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { test } from "./support/fixtures";
import { json } from "./support/sources";

const path = "/panels/earth-epic?from=earth";
const selector = '[data-panel="earth-epic"]:not([data-state="loading"]):visible';
const imageName = "Natural-color view of the full Earth from DSCOVR";
const firstId = "20261217000342";
const lastId = "20261217020516";
const frames = [
  { identifier: lastId, date: "2026-12-17 02:05:16", centroid_coordinates: { lat: -28.35, lon: 179.25 } },
  { identifier: firstId, date: "2026-12-17 00:03:42", centroid_coordinates: { lat: -27.14, lon: -131.05 } },
].map((frame) => ({ ...frame, image: `epic_1b_${frame.identifier}` }));

test("starts on the latest UTC frame and supports arrow-key scrubbing under reduced motion", async ({ app, page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  app.upstream.reply("/epic/", json(frames));
  await page.goto(app.url + path);

  const panel = page.locator(selector);
  await expect(panel).toHaveAttribute("data-state", "ready");
  await expect(panel.getByText("Latest available day: Dec 17, 2026")).toBeVisible();
  await expect(panel.getByText(/Centered on 28\.35° S, 179\.25° E/)).toBeVisible();
  const slider = panel.getByRole("slider", { name: "EPIC frame" });
  await expect(slider).toHaveAttribute("aria-valuetext", "02:05:16 UTC");
  const image = panel.getByRole("img", { name: imageName });
  await expect(image).toHaveAttribute("src", new RegExp(`/natural/2026/12/17/jpg/epic_1b_${lastId}\\.jpg$`));
  await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBeGreaterThan(0);
  await expect(panel.getByRole("button", { name: "Play time-lapse" })).toBeHidden();
  await slider.press("ArrowLeft");
  await expect(slider).toHaveAttribute("aria-valuetext", "00:03:42 UTC");
  await expect(image).toHaveAttribute("src", new RegExp(`${firstId}\\.jpg$`));
  await expect(panel.locator('output[aria-live="polite"]')).toHaveText("00:03:42 UTC");
  await expect(panel.getByText(/Centered on 27\.14° S, 131\.05° W/)).toBeVisible();
});

test("shows valid empty metadata without offering a retry", async ({ app, page }) => {
  await page.goto(app.url + path);
  const panel = page.locator(selector);
  await expect(panel).toHaveAttribute("data-state", "empty");
  await expect(panel.getByText("No EPIC images published for this date yet.")).toBeVisible();
  await expect(panel.getByRole("button", { name: "Retry" })).toHaveCount(0);
  expect(app.upstream.requests("/epic-image/")).toHaveLength(0);
});

test("keeps playback and scrubbing usable when an archive image fails", async ({ app, page }) => {
  app.upstream.reply("/epic/", json(frames));
  const imageFixture = readFileSync("tests/fixtures/swpc/image.jpg");
  app.upstream.reply("/epic-image/", (url) => url.pathname.endsWith(`${lastId}.jpg`)
    ? { status: 404, body: "" } : { headers: { "Content-Type": "image/jpeg" }, body: imageFixture });
  await page.goto(app.url + path);

  const panel = page.locator(selector);
  await expect(panel).toHaveAttribute("data-state", "ready");
  await expect(panel.getByText("EPIC frame unavailable.")).toBeVisible();
  const slider = panel.getByRole("slider", { name: "EPIC frame" });
  const play = panel.getByRole("button", { name: "Play time-lapse" });
  await expect(play).toBeVisible();
  await slider.press("ArrowLeft");
  const image = panel.getByRole("img", { name: imageName });
  await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBeGreaterThan(0);
  await expect(panel.getByText("EPIC frame unavailable.")).toHaveCount(0);
  await play.click();
  await expect(slider).toHaveAttribute("aria-valuetext", "02:05:16 UTC");
  await panel.getByRole("button", { name: "Pause time-lapse" }).click();
  await expect(play).toBeVisible();
});

test("shows a metadata request error and retries the feed", async ({ app, page }) => {
  app.upstream.reply("/epic/", "disconnect");
  await page.goto(app.url + path);

  const panel = page.locator(selector);
  await expect(panel).toHaveAttribute("data-state", "error");
  await expect(panel.locator('[data-error-kind="request"]').getByRole("alert")).toContainText("Could not reach NASA EPIC.");
  app.upstream.reply("/epic/", json([]));
  await panel.getByRole("button", { name: "Retry" }).click();
  await expect(panel).toHaveAttribute("data-state", "empty");
});
