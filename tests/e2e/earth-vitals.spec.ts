import { expect } from "@playwright/test";
import { test } from "./support/fixtures";

const path = "/panels/earth-vitals?from=earth";
const selector = '[data-panel="earth-vitals"]:not([data-state="loading"]):visible';
const temperature = [
  "Land-Ocean: Global Means",
  "Year,Jan,Feb,Mar,Apr,May,Jun,Jul,Aug,Sep,Oct,Nov,Dec,J-D,D-N,DJF,MAM,JJA,SON",
  "2026,1.2,1.3,1.1,1,1.1,1.2,1.1,1.2,1.1,1.2,1.72,***",
].join("\n");
const carbon = "# Mauna Loa observations\n2023,12,18,2023.96,428.10\n2024,12,18,2024.96,431.32";
const iceHeader = "Year, Month, Day, Extent, Missing, Source Data\nYYYY, MM, DD, 10^6 sq km, 10^6 sq km, Source data";
const medianHeader = "std Years = 1981-2010\nDOY, Average Extent, Std Deviation, 10th, 25th, 50th, 75th, 90th";

test("shows the temperature anomaly and each reading's date, source and comparison", async ({ app, page }) => {
  app.upstream.reply("/gistemp/", { body: temperature });
  app.upstream.reply("/gml/", { body: carbon });
  app.upstream.reply("/nsidc/", (url) => {
    const north = url.pathname.includes("/north/");
    return url.pathname.includes("climatology") ? {
      body: `${medianHeader}\n351, 10, 1, 9, 10, ${north ? 12.96 : 7.92}, 14, 15`,
    } : { body: `${iceHeader}\n2026, 12, 17, ${north ? 11.5 : 8.42}, 0, []` };
  });

  await page.goto(app.url + path);
  const panel = page.locator(selector);
  await expect(panel).toHaveAttribute("data-state", "ready");
  const gistemp = panel.locator('[data-vital="temperature"]');
  await expect(gistemp.getByText("+1.72 °C", { exact: true })).toBeVisible();
  await expect(gistemp.locator("time")).toHaveText("Nov 2026");
  await expect(gistemp).toContainText("vs 1951–1980 average");
  await expect(gistemp.getByRole("link", { name: "NASA GISS GISTEMP v4" })).toBeVisible();
  const gml = panel.locator('[data-vital="co2"]');
  await expect(gml).toHaveAttribute("data-freshness", "stale");
  await expect(gml).toContainText("431.32 ppm");
  await expect(gml).toContainText("+3.22 ppm vs a year ago");
  await expect(gml).toContainText("Recent months are preliminary");
  const arctic = panel.locator('[data-vital="arctic"]');
  await expect(arctic).toContainText("1.46 M km² below 1981–2010 median");
  const antarctic = panel.locator('[data-vital="antarctic"]');
  await expect(antarctic).toContainText("0.50 M km² above 1981–2010 median");
  await expect(antarctic.getByRole("img", { name: /Antarctic sea ice extent/ })).toBeVisible();
});

test("keeps other vital signs visible when one source fails and only retries that source", async ({ app, page }) => {
  app.upstream.reply("/gistemp/", { body: temperature });
  app.upstream.reply("/gml/", { status: 503, body: "" });
  await page.goto(app.url + path);

  const panel = page.locator(selector);
  await expect(panel).toHaveAttribute("data-state", "ready");
  const co2 = panel.locator('[data-vital="co2"]');
  await expect(co2).toHaveAttribute("data-state", "error");
  await expect(co2.getByRole("alert")).toContainText("HTTP 503");
  await expect(panel.locator('[data-vital="temperature"]').getByText("+1.72 °C", { exact: true })).toBeVisible();
  await expect(panel.locator('[data-vital="arctic"]')).toHaveAttribute("data-state", "empty");

  app.upstream.reply("/gml/", { body: carbon });
  await co2.getByRole("button", { name: "Retry" }).click();
  await expect(co2).toHaveAttribute("data-state", "ready");
  expect(app.upstream.requests("/gml/")).toHaveLength(2);
  expect(app.upstream.requests("/gistemp/")).toHaveLength(1);
});
