import { expect } from "@playwright/test";
import { test } from "./support/fixtures";
import { json } from "./support/sources";

const selector = '[data-panel="donki"]:not([data-state="loading"]):visible';

function observation(kpIndex: number, hoursAgo: number) {
  return { kpIndex, observedTime: new Date(Date.now() - hoursAgo * 3_600_000).toISOString(), source: "NOAA" };
}

test("shows compact storm history and shares the cached feed with the expanded table", async ({ app, page }) => {
  const readings = [observation(3.33, 1), observation(7.67, 3), observation(6, 5),
    observation(5, 7), observation(4, 9), observation(8, 11)];
  app.upstream.reply("/gst/", json([{ allKpIndex: readings.slice(1) }, { allKpIndex: readings.slice(0, 2) }]));

  await page.goto(`${app.url}/consoles/sun?apod=2026-12-05`);
  const panel = page.locator(selector);
  await expect(panel).toHaveAttribute("data-state", "ready");
  await expect(panel.locator("time").first()).toHaveAttribute("datetime", readings[0].observedTime);
  await expect(panel.getByRole("row")).toHaveCount(6);
  const query = app.upstream.requests("/gst/")[0].url.searchParams;
  expect(query.has("api_key")).toBe(false);
  expect(Date.parse(query.get("endDate")!) - Date.parse(query.get("startDate")!)).toBe(29 * 86_400_000);

  await panel.getByRole("link", { name: "Storm history" }).click();
  await expect(page).toHaveURL(/\/panels\/donki\?apod=2026-12-05&from=sun$/);
  await expect(panel.getByRole("heading", { level: 1, name: "Storm history" })).toBeVisible();
  await expect(panel.getByRole("table", { name: "Recorded Kp observations" }).getByRole("row")).toHaveCount(7);
  await expect(panel.getByRole("cell", { name: "7.67", exact: true })).toBeVisible();
  expect(app.upstream.requests("/gst/")).toHaveLength(1);
  await page.setViewportSize({ width: 390, height: 740 });
  expect(await page.locator("body").evaluate((body) => body.scrollWidth)).toBe(390);
  await page.getByRole("link", { name: "Back to Sun" }).click();
  await expect(page).toHaveURL(/\/consoles\/sun\?apod=2026-12-05&from=sun$/);
});

test("keeps valid empty history, malformed records, parsing, HTTP and request failures distinct", async ({ app, page }) => {
  app.upstream.reply("/gst/", json([], 503));
  await page.goto(`${app.url}/panels/donki`);
  const panel = page.locator(selector);
  const retry = panel.getByRole("button", { name: "Retry" });
  const alert = panel.getByRole("alert");
  await expect(panel).toHaveAttribute("data-state", "error");
  await expect(alert).toContainText("HTTP 503");

  app.upstream.reply("/gst/", { status: 200, body: "{" });
  await retry.click();
  await expect(alert).toContainText("unreadable JSON");

  app.upstream.reply("/gst/", json([{ allKpIndex: [] }]));
  await retry.click();
  await expect(panel.locator('[data-error-kind="schema"]')).toBeVisible();

  app.upstream.reply("/gst/", "disconnect");
  await retry.click();
  await expect(alert).toContainText("Could not reach NASA DONKI GST");

  app.upstream.reply("/gst/", json([]));
  await retry.click();
  await expect(panel).toHaveAttribute("data-state", "empty");
  await expect(panel.getByText("No geomagnetic storms in the last 30 days.")).toBeVisible();
  await expect(panel.locator("time")).toHaveCount(0);
  await expect(alert).toHaveCount(0);
});
