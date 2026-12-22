import { expect } from "@playwright/test";
import { sourceFixture, test as base, type Fixture } from "./support/fixtures";
import { json } from "./support/sources";

const emptyFeed = { element_count: 0, near_earth_objects: {} };
const overLimit = { error: { code: "OVER_RATE_LIMIT" } };
const panelSelector = '[data-panel="neows"]:not([data-state="loading"]):visible';

function readyFeed(date: string, extraCount = 0) {
  const approach = {
    close_approach_date: date,
    miss_distance: { kilometers: "1234567.8912345" },
    relative_velocity: { kilometers_per_hour: "27312.625" },
  };
  const diameter = { estimated_diameter_min: 0.123456789, estimated_diameter_max: 0.456789123 };
  return {
    element_count: 2 + extraCount,
    near_earth_objects: {
      [date]: [
        {
          id: "10001", name: "(2026 XA)", is_potentially_hazardous_asteroid: true,
          estimated_diameter: { kilometers: diameter }, close_approach_data: [approach],
        },
        {
          id: "10002", name: "(2026 XB)", is_potentially_hazardous_asteroid: false,
          estimated_diameter: { kilometers: { ...diameter, estimated_diameter_max: 0.234567891 } },
          close_approach_data: [{ ...approach, miss_distance: { kilometers: "2245678.01234" } }],
        },
        ...Array.from({ length: extraCount }, (_, index) => ({
          id: String(10003 + index),
          name: `(2026 XC${index})`,
          is_potentially_hazardous_asteroid: false,
          estimated_diameter: { kilometers: diameter },
          close_approach_data: [{ ...approach, miss_distance: { kilometers: String(3_000_000 + index) } }],
        })),
      ],
    },
  };
}

const test = base.extend<{ neo: Fixture<URL> }>({
  neo: async ({ app }, runTest) => {
    const fixture = sourceFixture(app, "/neo/", ({ url }) => url);
    fixture.reply((url) => json(readyFeed(url.searchParams.get("start_date") ?? "")));
    await runTest(fixture);
  },
});

test.use({ nasaKey: "neo-fixture-secret" });

test("shows a compact approach table and opens the full measurements using the same feed", async ({ page, neo }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const response = await page.goto(`${neo.url}/?apod=2026-12-05`);
  const panel = page.locator(panelSelector);
  await expect(panel).toHaveAttribute("data-state", "ready");
  await expect(panel.getByText("1.2M km", { exact: true })).toBeVisible();
  await expect(panel.getByText("1,234,567.8912345 km", { exact: true })).toHaveCount(0);
  const hazardous = panel.getByRole("row").filter({ hasText: "(2026 XA)" });
  await expect(hazardous.getByRole("cell", { name: "Yes", exact: true })).toBeVisible();
  await expect(hazardous.getByRole("meter")).toHaveAttribute("value", "0.456789123");
  await expect(panel.getByRole("row").filter({ hasText: "(2026 XB)" }).getByRole("cell", { name: "No" })).toBeVisible();
  await expect(panel.getByRole("link", { name: /more in expanded view/ })).toHaveCount(0);

  expect(await response?.text()).not.toContain("neo-fixture-secret");
  expect(neo.requests).toHaveLength(1);
  const query = neo.requests[0].searchParams;
  expect(query.get("api_key")).toBe("neo-fixture-secret");
  expect(Date.parse(query.get("end_date")!) - Date.parse(query.get("start_date")!)).toBe(6 * 86_400_000);

  await panel.getByRole("link", { name: "Near-Earth Objects" }).click();
  await expect(page).toHaveURL(/\/panels\/neows\?apod=2026-12-05$/);
  await expect(panel.getByRole("heading", { name: "Near-Earth Objects", level: 1 })).toBeVisible();
  const fullMissDistance = panel.getByRole("cell", { name: "1,234,567.8912345 km", exact: true });
  await expect(fullMissDistance).toBeVisible();
  await expect(panel.getByRole("cell", { name: "0.123456789–0.456789123 km", exact: true })).toBeVisible();
  await expect(panel.getByRole("cell", { name: "27,312.625 km/h", exact: true }).first()).toBeVisible();
  await expect(panel.getByRole("meter")).toHaveCount(0);
  expect(neo.requests).toHaveLength(1);

  await page.setViewportSize({ width: 390, height: 740 });
  await expect(fullMissDistance).toBeInViewport();
  expect(await page.locator("body").evaluate((body) => body.scrollWidth)).toBe(390);
  await page.getByRole("link", { name: "Back to dashboard" }).click();
  await expect(page).toHaveURL(/\/\?apod=2026-12-05$/);
});

test("shows only the approaches that fit in the Overview Panels section", async ({ page, neo }) => {
  const total = 14;
  neo.reply((url) => json(readyFeed(url.searchParams.get("start_date")!, total - 2)));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${neo.url}/?apod=2026-12-05`);
  const panel = page.locator(panelSelector);
  const rows = panel.locator("tbody tr");
  const more = panel.getByRole("link", { name: /^\+\d+ more in expanded view$/ });
  await expect(panel).toHaveAttribute("data-state", "ready");
  await expect(more).toBeVisible();

  async function checkPreview(width: number) {
    await expect.poll(async () => {
      const [last, footer] = await Promise.all([rows.last().boundingBox(), more.boundingBox()]);
      if (!last || !footer) return false;
      const gap = footer.y - (last.y + last.height);
      return gap >= -1 && gap < last.height;
    }).toBe(true);
    await expect.poll(async () => Number((await more.innerText()).match(/^\+(\d+)/)?.[1]) + await rows.count())
      .toBe(total);
    const count = await rows.count();
    expect(count).toBeGreaterThan(1);
    const panels = page.getByRole("region", { name: "Panels", exact: true });
    const order = await panels.locator("[data-panel]:visible").evaluateAll(
      (panels) => panels.map((item) => item.getAttribute("data-panel")),
    );
    expect(order).toEqual(["neows", "eonet", "iss"]);
    const [neoPanel, earth, iss] = await Promise.all(order.map(
      (id) => panels.locator(`[data-panel="${id}"]:visible`).boundingBox(),
    ));
    const hero = await page.locator('[data-panel="apod"]:visible').boundingBox();
    expect(neoPanel!.y).toBeGreaterThan(hero!.y + hero!.height);
    expect(Math.min(earth!.y, iss!.y)).toBeGreaterThan(neoPanel!.y + neoPanel!.height);
    if (width >= 768) {
      expect(earth!.y).toBe(iss!.y);
      expect(earth!.x + earth!.width).toBeLessThan(iss!.x);
      expect(neoPanel!.x + neoPanel!.width).toBeCloseTo(iss!.x + iss!.width, 0);
    } else {
      expect(iss!.y).toBeGreaterThan(earth!.y + earth!.height);
      expect(earth!.width).toBe(neoPanel!.width);
      expect(iss!.width).toBe(neoPanel!.width);
    }
    return count;
  }

  const desktopCount = await checkPreview(1440);
  await page.setViewportSize({ width: 1920, height: 1080 });
  await expect.poll(() => rows.count()).toBeGreaterThan(desktopCount);
  await checkPreview(1920);
  await page.setViewportSize({ width: 900, height: 900 });
  await checkPreview(900);
  await page.setViewportSize({ width: 390, height: 740 });
  await checkPreview(390);

  await more.click();
  await expect(page).toHaveURL(/\/panels\/neows\?apod=2026-12-05$/);
  await expect(rows).toHaveCount(total);
  await expect(more).toHaveCount(0);
});

test("distinguishes a quota denial with reset timing from a successful empty feed", async ({ page, neo }) => {
  const reset = new Date(Math.floor((Date.now() + 600_000) / 1000) * 1000);
  neo.reply(json(overLimit, 429, { "Retry-After": reset.toUTCString() }));
  await page.goto(`${neo.url}/`);
  const panel = page.locator(panelSelector);
  await expect(panel).toHaveAttribute("data-state", "error");
  await expect(panel.locator('[data-error-kind="rate_limit"]')).toBeVisible();
  await expect(panel.getByRole("alert")).toContainText("Data paused");
  await expect(panel.getByRole("alert")).toContainText("Rate limit reached");
  await expect(panel.getByRole("alert")).toContainText("Resets at");
  await expect(panel.getByRole("alert").locator("time")).toHaveAttribute("datetime", reset.toISOString());
  await expect(panel.getByRole("alert").locator("time")).toContainText("UTC");
  await expect(panel.locator('img[src$="/rate-limit.png"]')).toBeVisible();
  await expect(panel.getByText("Empty sky", { exact: true })).toHaveCount(0);

  await panel.getByRole("link", { name: "Near-Earth Objects" }).click();
  await expect(panel.getByRole("alert")).toContainText("Rate limit reached");
  await expect(panel.getByRole("alert").locator("time")).toHaveAttribute("datetime", reset.toISOString());
  expect(neo.requests).toHaveLength(1);

  neo.reply(json(overLimit, 200, { "Retry-After": "unknown" }));
  await panel.getByRole("button", { name: "Retry" }).click();
  await expect(panel.getByRole("alert")).toContainText("Reset time unavailable");
  await expect(panel.getByRole("alert").locator("time")).toHaveCount(0);

  neo.reply(json(emptyFeed, 200, { "X-RateLimit-Remaining": "0" }));
  await panel.getByRole("button", { name: "Retry" }).click();
  await expect(panel).toHaveAttribute("data-state", "empty");
  await expect(panel.getByText("Empty sky", { exact: true })).toBeVisible();
  await expect(panel.getByText("Live", { exact: true })).toBeVisible();
  await expect(panel.getByText("The sky is clear for this date range.")).toBeVisible();
  await expect(panel.locator('img[src$="/all-clear.png"]')).toBeVisible();
  await expect(panel.locator("time")).toHaveCount(2);
  await expect(panel.getByRole("alert")).toHaveCount(0);
});

test("keeps malformed feeds and upstream failures out of the empty state", async ({ page, neo }) => {
  neo.reply(json({ error: { code: "API_KEY_INVALID" } }, 403));
  await page.goto(`${neo.url}/panels/neows`);
  const panel = page.locator(panelSelector);
  const retry = panel.getByRole("button", { name: "Retry" });
  const alert = panel.getByRole("alert");
  await expect(panel).toHaveAttribute("data-state", "error");
  await expect(alert).toContainText("HTTP 403");

  neo.reply({ status: 200, body: "{" });
  await retry.click();
  await expect(alert).toContainText("unreadable JSON");

  neo.reply(json({ ...emptyFeed, element_count: 1 }));
  await retry.click();
  await expect(alert).toContainText("unexpected response format");

  neo.reply("disconnect");
  await retry.click();
  await expect(alert).toContainText("Could not reach NASA NeoWs");
  await expect(panel.getByText("Empty sky", { exact: true })).toHaveCount(0);
  await expect(panel.locator('img[src$="/rate-limit.png"]')).toHaveCount(0);
});
