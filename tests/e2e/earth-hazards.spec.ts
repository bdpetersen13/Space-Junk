import { expect } from "@playwright/test";
import { sampleDisasters, sampleQuakes } from "../fixtures/earth/example";
import { sourceFixture, test } from "./support/fixtures";
import { json } from "./support/sources";

const selector = (id: string) => `[data-panel="${id}"]:not([data-state="loading"]):visible`;
const disaster = sampleDisasters(Date.parse("2026-12-20T10:00:00Z")).features[0];
const storm = {
  id: "al062026", name: "Gert", classification: "TD", intensity: "25", pressure: "1008",
  latitudeNumeric: 17.1, longitudeNumeric: -58.4, movementDir: 285, movementSpeed: 9,
  lastUpdate: "2026-12-19T14:00:00Z",
  publicAdvisory: { url: "https://www.nhc.noaa.gov/text/MIATCPAT1.shtml" },
  forecastGraphics: { url: "https://www.nhc.noaa.gov/graphics_at1.shtml" },
};

test("Earthquakes links the USGS tsunami flag to official warnings and loads the selected feed", async ({ app, page }) => {
  const source = sourceFixture(app, "/usgs/", ({ url }) => url.pathname);
  const feed = sampleQuakes();
  source.reply((url) => url.pathname.endsWith("significant_month.geojson")
    ? json({ ...feed, metadata: { ...feed.metadata, count: 0 }, features: [] }) : json(feed));
  await page.goto(`${app.url}/panels/earth-quakes?from=earth`);

  const panel = page.locator(selector("earth-quakes"));
  await expect(panel).toHaveAttribute("data-state", "ready");
  const row = panel.getByRole("listitem").first();
  await expect(row).toContainText("Banda Sea");
  await expect(row.getByTitle("Magnitude type: mww")).toHaveText("M 6.2");
  await expect(row).toContainText("75.7 km deep");
  await expect(row).toContainText("42 felt reports");
  await expect(row).toContainText("PAGER yellow");
  await expect(row.locator("time")).toHaveAttribute("title", / UTC$/);
  await expect(row.getByRole("link", { name: "Tsunami flag: see official warnings" }))
    .toHaveAttribute("href", "https://www.tsunami.gov/");
  await expect(panel).not.toContainText("Tsunami occurred");

  await panel.getByRole("link", { name: "Past 7 days M4.5+" }).click();
  await expect(panel.getByRole("link", { name: "Past 7 days M4.5+" })).toHaveAttribute("aria-current", "page");
  expect(source.requests.some((path) => path.endsWith("/4.5_week.geojson"))).toBe(true);
  await panel.getByRole("link", { name: "Significant past 30 days" }).click();
  await expect(panel).toHaveAttribute("data-state", "empty");
  await expect(panel).toContainText("No significant earthquakes in the past 30 days.");
});

test("Earthquakes treats USGS count mismatch as a schema error", async ({ app, page }) => {
  const feed = sampleQuakes();
  app.upstream.reply("/usgs/", json({ ...feed, metadata: { ...feed.metadata, count: 0 } }));
  await page.goto(`${app.url}/panels/earth-quakes`);
  const panel = page.locator(selector("earth-quakes"));
  await expect(panel).toHaveAttribute("data-state", "error");
  await expect(panel.locator('[data-error-kind="schema"]')).toContainText("count");
  await expect(panel.getByRole("button", { name: "Retry" })).toBeVisible();
});

test("Disaster Alerts keeps only GDACS string true and sorts Red before Orange", async ({ app, page }) => {
  const source = sourceFixture(app, "/gdacs/", ({ url }) => url);
  source.reply(json({ type: "FeatureCollection", features: [
    disaster,
    { ...disaster, properties: { ...disaster.properties, name: "Outdated alert", eventid: 2, iscurrent: "false" } },
    { ...disaster, properties: { ...disaster.properties, name: "Boolean alert", eventid: 3, iscurrent: true } },
    { ...disaster, properties: { ...disaster.properties, name: "Red flood event", eventid: 4, eventtype: "FL", alertlevel: "Red" } },
  ] }));
  await page.goto(`${app.url}/panels/earth-disasters`);
  const panel = page.locator(selector("earth-disasters"));
  await expect(panel).toHaveAttribute("data-state", "ready");
  const rows = panel.getByRole("listitem");
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText("Red flood event");
  await expect(rows.nth(1)).toContainText("Magnitude 5.8M, Depth:10km");
  await expect(rows.nth(1).getByRole("link", { name: "GDACS report" })).toHaveAttribute("href", disaster.properties.url.report);
  expect(source.requests[0]?.searchParams.get("alertlevel")).toBe("Orange;Red");
});

test("Disaster Alerts displays the GDACS provider message on HTTP 400", async ({ app, page }) => {
  app.upstream.reply("/gdacs/", json({ message: "Invalid event date range." }, 400));
  await page.goto(`${app.url}/panels/earth-disasters`);
  const panel = page.locator(selector("earth-disasters"));
  await expect(panel).toHaveAttribute("data-state", "error");
  await expect(panel.locator('[data-error-kind="http"]')).toContainText("GDACS returned HTTP 400. Invalid event date range.");
});

test("valid empty GDACS and NHC results show empty panels", async ({ app, page }) => {
  await page.goto(`${app.url}/consoles/earth`);
  const disasters = page.locator(selector("earth-disasters"));
  const cyclones = page.locator(selector("earth-storms"));
  await expect(disasters).toHaveAttribute("data-state", "empty");
  await expect(disasters).toContainText("No current Orange or Red alerts.");
  await expect(cyclones).toHaveAttribute("data-state", "empty");
  await expect(cyclones).toContainText("No active tropical cyclones in NHC basins.");
  await expect(cyclones.locator('img[src="/assets/earth-icons/no-storms.png"]')).toBeVisible();
  await expect(cyclones.getByRole("alert")).toHaveCount(0);
});

test("Tropical Cyclones keeps valid NHC storms and counts a malformed record", async ({ app, page }) => {
  app.upstream.reply("/nhc/", json({ activeStorms: [storm, { ...storm, id: "broken", name: "Broken", pressure: "invalid" }] }));
  await page.goto(`${app.url}/panels/earth-storms`);
  const panel = page.locator(selector("earth-storms"));
  await expect(panel).toHaveAttribute("data-state", "ready");
  await expect(panel.getByRole("listitem")).toHaveCount(1);
  await expect(panel).toContainText("Tropical depression");
  await expect(panel).toContainText("25 kt (46 km/h)");
  await expect(panel).toContainText("1008 mb");
  await expect(panel).toContainText("17.1°N, 58.4°W");
  await expect(panel).toContainText("285° from north · 9 mph");
  await expect(panel.locator('[data-error-kind="schema"]')).toContainText("1 malformed storm record");
  await expect(panel.getByRole("link", { name: "Public advisory" })).toHaveAttribute("href", storm.publicAdvisory.url);
  await expect(panel.getByRole("link", { name: "Forecast graphics" })).toHaveAttribute("href", storm.forecastGraphics.url);
});

test("Tropical Cyclones keeps GDACS cyclones visible when the NHC request fails", async ({ app, page }) => {
  app.upstream.reply("/nhc/", json({}, 503));
  app.upstream.reply("/gdacs/", json({ type: "FeatureCollection", features: [
    disaster, { ...disaster, properties: { ...disaster.properties, eventtype: "TC", eventid: 5, name: "Typhoon example" } },
  ] }));
  await page.goto(`${app.url}/panels/earth-storms`);
  const panel = page.locator(selector("earth-storms"));
  await expect(panel).toHaveAttribute("data-state", "ready");
  await expect(panel.getByRole("alert")).toContainText("NOAA NHC returned HTTP 503.");
  await expect(panel.getByRole("button", { name: "Retry" })).toBeVisible();
  await expect(panel.getByRole("heading", { name: "Global alerts" })).toBeVisible();
  await expect(panel.getByRole("listitem")).toHaveCount(1);
  await expect(panel).toContainText("Typhoon example");
});
