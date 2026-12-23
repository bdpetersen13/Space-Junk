import { expect } from "@playwright/test";
import { gpFixture, gpHeader, gpRow } from "../fixtures/celestrak/gp";
import { socratesFixture } from "../fixtures/celestrak/socrates";
import { sourceFixture, stubEarthImagery, test } from "./support/fixtures";

const selector = (id: string) => `[data-panel="${id}"]:not([data-state="loading"]):visible`;
const csv = (body: string, status = 200) => ({ body, status, headers: { "Content-Type": "text/csv" } });
const html = (body: string) => ({ body, headers: { "Content-Type": "text/html" } });

test("Conjunction Watch excludes formation flying, labels the risk metric and loads the ISS table only in expanded view", async ({ app, page }) => {
  const source = sourceFixture(app, "/celestrak/", ({ url }) => url);
  source.reply((url) => url.pathname.endsWith("table-socrates.php") ? html(socratesFixture()) : csv(gpHeader));
  await page.goto(`${app.url}/consoles/orbit`);

  const panel = page.locator(selector("orbit-conjunctions"));
  await expect(panel).toHaveAttribute("data-state", "ready");
  const approaches = panel.getByRole("table", { name: "Closest approaches" });
  const firstPair = approaches.getByRole("row").nth(1);
  await expect(firstPair).toContainText("STARLINK-11106");
  await expect(firstPair.getByRole("cell", { name: "9 m", exact: true })).toBeVisible();
  await expect(firstPair.getByRole("cell", { name: "14.30 km/s", exact: true })).toBeVisible();
  await expect(approaches.getByRole("columnheader", { name: "Max. probability (SOCRATES)" })).toBeVisible();
  await expect(panel).toContainText("Excluded: 1 formation-flying pair (relative speed < 0.5 km/s)");
  await expect(panel).not.toContainText("COSMOS 2581");
  await firstPair.getByRole("button", { name: /Locate pair/ }).click();
  await expect(firstPair.getByRole("status")).toContainText("Object not in the loaded sets");
  await expect(firstPair.getByRole("link", { name: /SOCRATES/ })).toHaveAttribute("href", /CATNR=59765,57429/);
  expect(source.requests.some((url) => url.searchParams.get("CATNR") === "25544,")).toBe(false);

  await panel.getByRole("link", { name: "Conjunction Watch" }).click();
  await expect(page.getByRole("heading", { name: "Conjunction Watch", level: 1 })).toBeVisible();
  await expect(panel.getByRole("table", { name: "ISS conjunctions", exact: true })).toBeVisible();
  expect(source.requests.filter((url) => url.searchParams.get("CATNR") === "25544,")).toHaveLength(1);
});

test("Conjunction Watch shows its illustration for a valid empty table", async ({ app, page }) => {
  const source = sourceFixture(app, "/celestrak/", ({ url }) => url);
  source.reply(html(socratesFixture("empty")));
  await page.goto(`${app.url}/panels/orbit-conjunctions`);

  const panel = page.locator(selector("orbit-conjunctions"));
  await expect(panel).toHaveAttribute("data-state", "empty");
  await expect(panel.getByText("No close approaches above 0.5 km/s in this run.").first()).toBeVisible();
  await expect(panel.getByRole("alert")).toHaveCount(0);
});

test("Conjunction Watch reports a malformed table as a schema failure", async ({ app, page }) => {
  const source = sourceFixture(app, "/celestrak/", ({ url }) => url);
  source.reply(html(socratesFixture().replaceAll("Max<br>Prob", "Unrecognized column")));
  await page.goto(`${app.url}/panels/orbit-conjunctions`);

  const panel = page.locator(selector("orbit-conjunctions"));
  await expect(panel).toHaveAttribute("data-state", "error");
  await expect(panel.locator('[data-error-kind="schema"]').first()).toBeVisible();
  await expect(panel.getByRole("table")).toHaveCount(0);
});

test("Reentry Watch sorts computed perigees and links to external predictions", async ({ app, page }) => {
  const source = sourceFixture(app, "/celestrak/", ({ url }) => url);
  const epoch = new Date(Date.now() - 3_600_000).toISOString().slice(0, -1);
  source.reply(csv([
    gpHeader, gpRow("Higher R/B", 90001, epoch, "15.5"), gpRow("Lower R/B", 101513, epoch, "16"),
  ].join("\n")));
  await page.goto(`${app.url}/panels/orbit-reentry`);

  const panel = page.locator(selector("orbit-reentry"));
  await expect(panel).toHaveAttribute("data-state", "ready");
  const table = panel.getByRole("table", { name: "Objects flagged as potential decays" });
  await expect(table.getByRole("row").nth(1)).toContainText("NORAD 101513");
  await expect(table.getByRole("row").nth(1)).toContainText("Rocket body");
  await expect(table.getByRole("columnheader", { name: "Computed perigee" })).toBeVisible();
  await expect(table.getByRole("columnheader", { name: "Elements age" })).toBeVisible();
  await expect(table.getByRole("columnheader", { name: /reentry|prediction/i })).toHaveCount(0);
  await expect(panel.getByRole("link", { name: "Aerospace Corporation" })).toHaveAttribute("href", "https://aerospace.org/reentries/grid");
  await expect(panel.getByRole("link", { name: "ESA", exact: true })).toHaveAttribute("href", "https://reentry.esoc.esa.int/home/");
});

for (const { name, reply, state } of [
  { name: "valid header with no objects", reply: csv(gpHeader), state: "empty" },
  { name: "HTTP denial", reply: csv("Access paused", 403), state: "error" },
]) {
  test(`Reentry Watch handles ${name}`, async ({ app, page }) => {
    const source = sourceFixture(app, "/celestrak/", ({ url }) => url);
    source.reply(reply);
    await page.goto(`${app.url}/panels/orbit-reentry`);

    const panel = page.locator(selector("orbit-reentry"));
    await expect(panel).toHaveAttribute("data-state", state);
    if (state === "empty") {
      await expect(panel.getByText("No objects flagged as potential decays.")).toBeVisible();
      await expect(panel.getByRole("alert")).toHaveCount(0);
    } else {
      await expect(panel.locator('[data-error-kind="http"]')).toBeVisible();
      await expect(panel.getByRole("button", { name: /Next attempt after/ })).toBeDisabled();
      await page.reload();
      await expect(panel).toHaveAttribute("data-state", "error");
      expect(source.requests).toHaveLength(1);
    }
  });
}

test("Debris Clouds counts fragments and keeps card failures independent", async ({ app, page }) => {
  const source = sourceFixture(app, "/celestrak/", ({ url }) => url);
  source.reply((url) => {
    if (url.searchParams.get("NAME") === "COSMOS 1408 DEB") {
      return csv([gpHeader, gpRow("COSMOS 1408 DEB", 50032), gpRow("COSMOS 1408 DEB", 50621)].join("\n"));
    }
    if (url.searchParams.get("GROUP") === "fengyun-1c-debris") {
      return csv([gpHeader, gpRow("FENGYUN 1C", 25730), gpRow("FENGYUN 1C DEB", 30591)].join("\n"));
    }
    if (url.searchParams.get("GROUP") === "iridium-33-debris") return csv("invalid,header");
    return csv(gpHeader);
  });
  await page.goto(`${app.url}/consoles/orbit`);

  const panel = page.locator(selector("orbit-debris-clouds"));
  await expect(panel).toHaveAttribute("data-state", "ready");
  const cosmos = panel.locator('[data-cloud="cosmos-1408-debris"]');
  await expect(cosmos).toContainText("Tracked pieces with current elements: 2");
  const fengyun = panel.locator('[data-cloud="fengyun-1c-debris"]');
  await expect(fengyun).toContainText("Tracked pieces with current elements: 1");
  await expect(fengyun).toContainText("Parent object listed separately · NORAD 25730");
  await expect(panel.locator('[data-cloud="iridium-33-debris"] [data-error-kind="schema"]')).toBeVisible();
  await expect(panel.locator('[data-cloud="cosmos-2251-debris"]')).toContainText("No tracked pieces with current elements");

  const set = page.locator('[data-panel="orbit-field"] [data-set="cosmos-1408-debris"]');
  await expect(set).toHaveAttribute("aria-pressed", "false");
  await cosmos.getByRole("button", { name: /Show on globe/ }).click();
  await expect(set).toHaveAttribute("aria-pressed", "true");
  await expect(set).toHaveAttribute("data-feed-state", "ready");
  expect(source.requests.filter((url) => url.searchParams.get("NAME") === "COSMOS 1408 DEB")).toHaveLength(1);
});

test("Census keeps the screening totals and exposes loaded altitude counts when recent launches fail", async ({ app, page }) => {
  const source = sourceFixture(app, "/celestrak/", ({ url }) => url);
  source.reply((url) => {
    if (url.pathname.endsWith("table-socrates.php")) return html(socratesFixture());
    const group = url.searchParams.get("GROUP");
    if (group === "last-30-days") return csv("broken,header");
    return group === "stations" ? csv(gpFixture()) : csv(gpHeader);
  });
  await page.setViewportSize({ width: 390, height: 740 });
  await stubEarthImagery(page);
  await page.goto(`${app.url}/consoles/orbit`);

  const census = page.locator(selector("orbit-census"));
  await expect(census).toHaveAttribute("data-state", "ready");
  await expect(census.getByText("16,954", { exact: true })).toBeVisible();
  await expect(census.getByText("33,071", { exact: true })).toBeVisible();
  await expect(census.locator('[data-error-kind="schema"]')).toContainText("Recent launches unavailable");
  await expect(census.getByText("Highest catalog number loaded: 101,512")).toBeVisible({ timeout: 15_000 });
  await census.getByText("Altitude counts", { exact: true }).click();
  const altitudes = census.getByRole("table", { name: "Current altitude counts" });
  await expect(altitudes.getByRole("rowheader", { name: "200–299 km" })).toBeVisible();
  await expect(altitudes.getByRole("rowheader", { name: "GEO", exact: true })).toBeVisible();
  expect(await page.locator("body").evaluate((body) => body.scrollWidth)).toBe(390);
});
