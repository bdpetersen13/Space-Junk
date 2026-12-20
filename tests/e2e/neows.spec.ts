import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { expect, test as base } from "@playwright/test";

type Response = { body: string; status: number; headers?: Record<string, string> } | "disconnect";
type MockReply = Response | ((url: URL) => Response);

const json = (body: unknown, status = 200, headers?: Record<string, string>): Response =>
  ({ body: JSON.stringify(body), status, headers });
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

const test = base.extend<{
  neo: { url: string; requests: URL[]; reply: (response: MockReply) => void };
}>({
  neo: async ({}, runTest) => {
    let response: MockReply | undefined;
    const requests: URL[] = [];
    const upstream = createServer((request, reply) => {
      const url = new URL(request.url ?? "/", "http://fixture.local");
      if (!url.pathname.startsWith("/neo/")) {
        reply.writeHead(200, { "Content-Type": "application/json" });
        reply.end(url.pathname.startsWith("/iss/") ? "{}"
          : url.pathname.startsWith("/eonet/") ? '{"type":"FeatureCollection","features":[]}' : "[]");
        return;
      }
      requests.push(url);
      const next = typeof response === "function"
        ? response(url)
        : response ?? json(readyFeed(url.searchParams.get("start_date") ?? ""));
      if (next === "disconnect") {
        request.socket.destroy();
        return;
      }
      reply.writeHead(next.status, { "Content-Type": "application/json", ...next.headers });
      reply.end(next.body);
    });
    upstream.listen(0, "127.0.0.1");
    await once(upstream, "listening");
    const origin = `http://127.0.0.1:${(upstream.address() as AddressInfo).port}`;
    const child = spawn(process.execPath, [
      require.resolve("next/dist/bin/next"), "start", "--hostname", "127.0.0.1", "--port", "0",
    ], {
      env: {
        ...process.env,
        NASA_API_KEY: "neo-fixture-secret",
        NEOWS_API_URL: `${origin}/neo/${randomUUID()}/feed`,
        APOD_API_URL: `${origin}/apod/${randomUUID()}`,
        ISS_API_URL: `${origin}/iss/${randomUUID()}`,
        DONKI_GST_API_URL: `${origin}/gst/${randomUUID()}`,
        EONET_API_URL: `${origin}/eonet/${randomUUID()}`,
      },
    });

    try {
      const url = await new Promise<string>((resolve, reject) => {
        let output = "";
        const timer = setTimeout(() => reject(new Error(`Next did not start.\n${output}`)), 15_000);
        child.once("error", (error) => {
          clearTimeout(timer);
          reject(error);
        });
        child.once("exit", () => {
          clearTimeout(timer);
          reject(new Error(`Next exited.\n${output}`));
        });
        child.stderr?.on("data", (chunk) => { output += String(chunk); });
        child.stdout?.on("data", (chunk) => {
          output += String(chunk);
          const readyUrl = output.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
          if (readyUrl && output.includes("Ready in")) {
            clearTimeout(timer);
            resolve(readyUrl);
          }
        });
      });
      await runTest({ url, requests, reply: (next) => { response = next; } });
    } finally {
      if (child.exitCode === null && child.signalCode === null && child.pid) {
        const exited = once(child, "exit");
        child.kill();
        await exited;
      }
      upstream.closeAllConnections();
      upstream.close();
    }
  },
});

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

test("shows only the approaches that fit and places Space Weather below both maps", async ({ page, neo }) => {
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
    const order = await page.locator(".dashboard-grid > [data-panel]:visible").evaluateAll(
      (panels) => panels.map((item) => item.getAttribute("data-panel")),
    );
    expect(order).toEqual(["apod", "neows", "eonet", "iss", "donki"]);
    const [apod, neoPanel, earth, iss, weather] = await Promise.all(order.map(
      (id) => page.locator(`.dashboard-grid > [data-panel="${id}"]:visible`).boundingBox(),
    ));
    expect(weather!.y).toBeGreaterThan(Math.max(earth!.y + earth!.height, iss!.y + iss!.height));
    expect(weather!.x).toBe(apod!.x);
    expect(weather!.x + weather!.width).toBeCloseTo(Math.max(neoPanel!.x + neoPanel!.width, iss!.x + iss!.width), 0);
    if (width >= 1200) {
      expect(neoPanel!.y).toBe(apod!.y);
      expect(neoPanel!.height).toBe(apod!.height);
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
