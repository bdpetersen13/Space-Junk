import { expect } from "@playwright/test";
import { sourceFixture, test } from "./support/fixtures";
import { json, swpcReply } from "./support/sources";

const windPath = "/json/rtsw/rtsw_wind_1m.json";
const magPath = "/json/rtsw/rtsw_mag_1m.json";
const alertsPath = "/products/alerts.json";
const regionsPath = "/json/solar_regions.json";
const windSelector = '[data-panel="sun-wind"]:not([data-state="loading"]):visible';
const alertsSelector = '[data-panel="sun-alerts"]:not([data-state="loading"]):visible';
const cycleSelector = '[data-panel="sun-cycle"]:not([data-state="loading"]):visible';

test("solar wind names the active source, marks changes and mutes stale measurements", async ({ page, app }) => {
  const swpc = sourceFixture(app, "/swpc/", ({ url }) => url);
  const earlier = new Date(Date.now() - 50 * 60_000).toISOString();
  const latest = new Date(Date.now() - 16 * 60_000).toISOString();
  const sources = [
    { time_tag: latest, source: "SOLAR1", active: true },
    { time_tag: earlier, source: "ACE", active: true },
  ];
  swpc.reply((url) => {
    if (url.pathname.endsWith(windPath)) return json(sources.map((row) => ({ ...row, proton_speed: 460, proton_density: 2 })));
    if (url.pathname.endsWith(magPath)) return json(sources.map((row) => ({ ...row, bt: 5, bz_gsm: -2 })));
    return swpcReply(url);
  });

  await page.goto(`${app.url}/panels/sun-wind`);
  const panel = page.locator(windSelector);
  await expect(panel).toHaveAttribute("data-state", "ready");
  await expect(panel.getByText("Measured by SOLAR1 · active source")).toBeVisible();
  await expect(panel.getByText("Stale data", { exact: true })).toBeVisible();
  await expect(panel.locator(`time[datetime="${latest}"]`)).toBeVisible();
  await expect(panel.getByRole("img", { name: /24-hour/ })).toHaveCount(3);
  await expect(panel.locator('[data-source-change="SOLAR1"]')).toHaveCount(3);
  await expect(panel.getByText("5 · Bz -2 nT (southward)")).toBeVisible();
});

test("solar wind rejects quoted numbers and distinguishes a missing active source", async ({ page, app }) => {
  const swpc = sourceFixture(app, "/swpc/", ({ url }) => url);
  const time_tag = new Date(Date.now() - 60_000).toISOString();
  swpc.reply((url) => {
    if (url.pathname.endsWith(windPath)) {
      return json([{ time_tag, source: "ACE", active: true, proton_speed: "395.2", proton_density: 2 }]);
    }
    if (url.pathname.endsWith(magPath)) return json([{ time_tag, source: "ACE", active: false, bt: 5, bz_gsm: -2 }]);
    return swpcReply(url);
  });

  await page.goto(`${app.url}/panels/sun-wind`);
  const panel = page.locator(windSelector);
  await expect(panel).toHaveAttribute("data-state", "error");
  await expect(panel.locator('[data-error-kind="schema"]')).toBeVisible();
  await expect(panel.getByRole("img", { name: /24-hour/ })).toHaveCount(0);

  swpc.reply((url) => {
    if (url.pathname.endsWith(windPath)) {
      return json([{ time_tag, source: "ACE", active: false, proton_speed: 395.2, proton_density: 2 }]);
    }
    return swpcReply(url);
  });
  await panel.getByRole("button", { name: "Retry" }).click();
  await expect(panel.getByText("No active solar wind source in the last 24 hours.")).toBeVisible();
  expect(swpc.requests.filter(({ pathname }) => pathname.endsWith(windPath))).toHaveLength(2);
  expect(swpc.requests.filter(({ pathname }) => pathname.endsWith(magPath))).toHaveLength(1);
});

test("alerts show the recent NOAA headlines and expand the original message", async ({ page, app }) => {
  const swpc = sourceFixture(app, "/swpc/", ({ url }) => url);
  const message = "Space Weather Message Code: WATA20\r\nSerial Number: 1143\r\n\r\nWATCH: Example geomagnetic storm watch\n  Comment:  Winds are expected.\n";
  const issue = (daysAgo: number) => new Date(Date.now() - daysAgo * 86_400_000).toISOString().slice(0, -1).replace("T", " ");
  swpc.reply((url) => url.pathname.endsWith(alertsPath) ? json([
    { product_id: "OUT", issue_datetime: issue(8), message: "Space Weather Message Code: ALTK04\nALERT: Older message" },
    { product_id: "K04A", issue_datetime: issue(2), message: "Space Weather Message Code: ALTK04\nALERT: Previous alert" },
    { product_id: "A20F", issue_datetime: issue(1), message },
  ]) : swpcReply(url));

  await page.goto(`${app.url}/panels/sun-alerts`);
  const panel = page.locator(alertsSelector);
  await expect(panel).toHaveAttribute("data-state", "ready");
  const rows = panel.getByRole("listitem");
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText("Watch · WATA20");
  await expect(rows.first()).toContainText("WATCH: Example geomagnetic storm watch");
  await expect(rows.first().locator("time")).toContainText("UTC");
  await expect(rows.first().locator("pre")).toBeHidden();
  await rows.first().locator("summary").click();
  const pre = rows.first().locator("pre");
  await expect(pre).toBeVisible();
  expect((await pre.textContent())?.replace(/\r\n/g, "\n")).toBe(message.replace(/\r\n/g, "\n"));
  await expect(panel.getByRole("link", { name: "3-Day Forecast" })).toBeVisible();
});

test("cycle observations and forecast remain visible when the regions request fails", async ({ page, app }) => {
  const swpc = sourceFixture(app, "/swpc/", ({ url }) => url);
  swpc.reply((url) => url.pathname.endsWith(regionsPath) ? json({}, 503) : swpcReply(url));

  await page.setViewportSize({ width: 390, height: 740 });
  await page.goto(`${app.url}/panels/sun-cycle`);
  const panel = page.locator(cycleSelector);
  await expect(panel).toHaveAttribute("data-state", "ready");
  await expect(panel.getByRole("img", { name: /Monthly sunspot numbers/ })).toBeVisible();
  await expect(panel.getByText(/Sunspot number .*67\.0/)).toBeVisible();
  await expect(panel.getByRole("alert")).toContainText("HTTP 503");
  await expect(panel.getByRole("table")).toHaveCount(0);

  swpc.reply(swpcReply);
  await panel.getByRole("button", { name: "Retry" }).click();
  await expect(panel.getByRole("table", { name: /Numbered regions/ })).toBeVisible();
  await expect(panel.getByRole("cell", { name: "S01W66" })).toBeVisible();
  await expect(panel.getByRole("alert")).toHaveCount(0);
  expect(swpc.requests.filter(({ pathname }) => pathname.endsWith(regionsPath))).toHaveLength(2);
  expect(swpc.requests.filter(({ pathname }) => pathname.endsWith("-solar-cycle-indices.json"))).toHaveLength(1);
  expect(await page.locator("body").evaluate((body) => body.scrollWidth)).toBe(390);
});

test("alerts distinguish unreadable JSON from a valid empty seven-day window", async ({ page, app }) => {
  const swpc = sourceFixture(app, "/swpc/", ({ url }) => url);
  swpc.reply((url) => url.pathname.endsWith(alertsPath) ? { body: "{" } : swpcReply(url));

  await page.goto(`${app.url}/panels/sun-alerts`);
  const panel = page.locator(alertsSelector);
  await expect(panel).toHaveAttribute("data-state", "error");
  await expect(panel.locator('[data-error-kind="parse"]')).toBeVisible();

  swpc.reply((url) => url.pathname.endsWith(alertsPath) ? json([]) : swpcReply(url));
  await panel.getByRole("button", { name: "Retry" }).click();
  await expect(panel).toHaveAttribute("data-state", "empty");
  await expect(panel.getByText("No SWPC messages in the last 7 days.")).toBeVisible();
  await expect(panel.getByRole("alert")).toHaveCount(0);
});
