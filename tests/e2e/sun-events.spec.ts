import { expect } from "@playwright/test";
import { cmeEvent, flareEvent } from "../fixtures/donki/events";
import { swpcProduct } from "../fixtures/swpc/products";
import { test } from "./support/fixtures";
import { json, swpcReply } from "./support/sources";

const xrayPanel = '[data-panel="sun-xray"]:not([data-state="loading"]):visible';
const cmePanel = '[data-panel="sun-cme"]:not([data-state="loading"]):visible';
const swpcHistoryFile = "xray-flares-7-day.json";

test("keeps the chart and latest flare visible on a quiet day", async ({ page, app }) => {
  await page.goto(`${app.url}/panels/sun-xray?from=sun`);
  const panel = page.locator(xrayPanel);
  await expect(panel).toHaveAttribute("data-state", "ready");
  await expect(panel.getByText("No C-class or stronger flares in the last 7 days.")).toBeVisible();
  await expect(panel.locator('img[src$="/quiet-sun.png"]')).toBeVisible();
  await expect(panel.getByRole("heading", { name: "Latest flare B2.7" })).toBeVisible();
  await expect(panel.getByRole("region", { name: "Latest flare B2.7" }).locator("time")).toHaveCount(3);
  await expect(panel.getByText("Peak ratio", { exact: true })).toHaveCount(0);
  await expect(panel.getByText("Unk", { exact: true })).toHaveCount(0);
  await expect(panel.getByText("0.05–0.4 nm", { exact: true })).toBeVisible();
  const scrubber = panel.getByRole("slider", { name: "Inspect X-ray flux readings" });
  await expect(scrubber).toHaveAttribute("aria-valuenow", "3");
  await scrubber.focus();
  await scrubber.press("ArrowLeft");
  await expect(scrubber).toHaveAttribute("aria-valuenow", "2");
  await scrubber.press("Home");
  await expect(scrubber).toHaveAttribute("aria-valuetext", /2\.7e-7 W\/m²/);
  await expect(page.getByRole("link", { name: "Back to Sun" })).toHaveAttribute("href", /\/consoles\/sun/);
});

test("links a flare marker to its history row and renders the DONKI region", async ({ page, app }) => {
  const epoch = Date.now();
  const product = "json/goes/primary/xray-flares-7-day.json";
  const [base] = swpcProduct(product, epoch) as [{ max_time: string }];
  const published = { ...base, max_class: "M2.3", max_xrlong: 2.3e-5 };
  const flare = flareEvent(epoch);
  app.upstream.reply("/swpc/", (url) => url.pathname.endsWith(swpcHistoryFile) ? json([published]) : swpcReply(url));
  app.upstream.reply("/donki/", (url) => url.pathname.endsWith("/FLR") ? json([flare]) : json([]));
  await page.goto(`${app.url}/panels/sun-xray`);
  const panel = page.locator(xrayPanel);
  await expect(panel.getByText("Source region S12E90")).toBeVisible();
  await expect(panel.getByRole("link", { name: "DONKI analysis" })).toHaveAttribute("href", flare.link);
  await panel.getByRole("link", { name: /^M2\.3 flare peak/ }).click();
  const row = panel.locator("li:target");
  await expect(row).toContainText("M2.3");
  await expect(row.locator("time")).toHaveAttribute("datetime", published.max_time);
});

test("keeps flux after a flare list failure and retries only the failed product", async ({ page, app }) => {
  app.upstream.reply("/swpc/", (url) => url.pathname.endsWith(swpcHistoryFile) ? json([], 503) : swpcReply(url));
  await page.goto(`${app.url}/panels/sun-xray`);
  const panel = page.locator(xrayPanel);
  await expect(panel).toHaveAttribute("data-state", "ready");
  await expect(panel.getByRole("slider")).toBeVisible();
  await expect(panel.getByRole("alert")).toContainText("NOAA SWPC flare history returned HTTP 503.");
  await expect(panel.getByText("No C-class or stronger flares in the last 7 days.")).toHaveCount(0);
  app.upstream.reply("/swpc/", swpcReply);
  await panel.getByRole("button", { name: "Retry" }).click();
  await expect(panel.getByRole("alert")).toHaveCount(0);
  await expect(panel.getByText("No C-class or stronger flares in the last 7 days.")).toBeVisible();
  const requests = app.upstream.requests("/swpc/");
  expect(requests.filter(({ url }) => url.pathname.endsWith(swpcHistoryFile))).toHaveLength(2);
  expect(requests.filter(({ url }) => url.pathname.endsWith("xrays-7-day.json"))).toHaveLength(1);
});

test("treats invalid flux as a panel error", async ({ page, app }) => {
  app.upstream.reply("/swpc/", (url) => url.pathname.endsWith("xrays-7-day.json") ? json([]) : swpcReply(url));
  await page.goto(`${app.url}/panels/sun-xray`);
  const panel = page.locator(xrayPanel);
  await expect(panel).toHaveAttribute("data-state", "error");
  await expect(panel.locator('[data-error-kind="schema"]')).toContainText("NOAA SWPC X-ray flux");
  await expect(panel.getByRole("slider")).toHaveCount(0);
});

test("keeps CME HTTP, parse, schema, request and empty results distinct", async ({ page, app }) => {
  app.upstream.reply("/donki/", json([], 503));
  await page.goto(`${app.url}/panels/sun-cme`);
  const panel = page.locator(cmePanel);
  const retry = panel.getByRole("button", { name: "Retry" });
  await expect(panel).toHaveAttribute("data-state", "error");
  await expect(panel.locator('[data-error-kind="http"]')).toContainText("HTTP 503");
  app.upstream.reply("/donki/", { status: 200, body: "{" });
  await retry.click();
  await expect(panel.locator('[data-error-kind="parse"]')).toContainText("unreadable JSON");
  app.upstream.reply("/donki/", json([{}]));
  await retry.click();
  await expect(panel.locator('[data-error-kind="schema"]')).toContainText("unexpected event format");
  app.upstream.reply("/donki/", "disconnect");
  await retry.click();
  await expect(panel.locator('[data-error-kind="request"]')).toContainText("Could not reach NASA DONKI CME");
  app.upstream.reply("/donki/", json([]));
  await retry.click();
  await expect(panel).toHaveAttribute("data-state", "empty");
  await expect(panel.getByText("No CMEs catalogued in the last 30 days.")).toBeVisible();
  await expect(panel.getByRole("alert")).toHaveCount(0);
});

test("renders only the selected CME analysis, using a keyless 30-day request", async ({ page, app }) => {
  app.upstream.reply("/donki/", json([cmeEvent()]));
  await page.goto(`${app.url}/panels/sun-cme`);
  const panel = page.locator(cmePanel);
  await expect(panel).toHaveAttribute("data-state", "ready");
  await expect(panel.getByText("750 km/s")).toBeVisible();
  await expect(panel.getByText("24°")).toBeVisible();
  await expect(panel.getByText("S12E90")).toBeVisible();
  await expect(panel.getByText("1400 km/s")).toHaveCount(0);
  await expect(panel.getByText(/arrival/i)).toHaveCount(0);
  await panel.locator("[aria-describedby^='cme-type-']").focus();
  await expect(panel.getByRole("tooltip")).toHaveText("Common");
  const [{ url }] = app.upstream.requests("/donki/");
  expect(url.pathname).toMatch(/\/get\/CME$/);
  expect(url.searchParams.has("api_key")).toBe(false);
  expect(Date.parse(url.searchParams.get("endDate")!) - Date.parse(url.searchParams.get("startDate")!)).toBe(29 * 86_400_000);
});
