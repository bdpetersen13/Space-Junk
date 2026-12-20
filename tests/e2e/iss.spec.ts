import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { expect, test as base } from "@playwright/test";
import { issMapGeometry } from "../../app/panels/iss/geometry";

const telemetry = {
  latitude: 18.42,
  longitude: 179.25,
  altitude: 418.24,
  velocity: 27590.8,
  visibility: "daylight",
  footprint: 4480,
  solar_lat: -12.34,
  solar_lon: 238.786,
  timestamp: 1797632000,
  units: "kilometers",
};
const panelSelector = '[data-panel="iss"]:not([data-state="loading"]):visible';
const locale = "en-NZ";
const timeZone = "Pacific/Auckland";

function localTimestamp(dateTime: string) {
  const instant = new Date(dateTime);
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone });
  const time = new Intl.DateTimeFormat(locale, {
    hour: "numeric", minute: "2-digit", second: "2-digit", timeZoneName: "short", timeZone,
  });
  return `${date.format(instant)} ${time.format(instant)}`;
}

type Reply = { body: string; status: number } | "disconnect";
function json(body: unknown, status = 200): Reply {
  return { body: JSON.stringify(body), status };
}

const test = base.extend<{ iss: { url: string; reply: (next: Reply) => void; requests: string[] } }>({
  iss: async ({ page }, runTest) => {
    const requests: string[] = [];
    let response = json(telemetry);
    const upstream = createServer((request, reply) => {
      const url = new URL(request.url ?? "/", "http://fixture.local");
      if (url.pathname.startsWith("/neo/")) {
        reply.writeHead(200, { "Content-Type": "application/json" })
          .end('{"element_count":0,"near_earth_objects":{}}');
        return;
      }
      if (!url.pathname.startsWith("/iss/")) {
        reply.writeHead(200, { "Content-Type": "application/json" }).end(
          url.pathname.startsWith("/eonet/") ? '{"type":"FeatureCollection","features":[]}' : "[]",
        );
        return;
      }
      requests.push(url.pathname + url.search);
      if (url.pathname.endsWith("/positions")) {
        const timestamps = url.searchParams.get("timestamps")?.split(",") ?? [];
        reply.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(
          timestamps.map((timestamp, index) => ({
            timestamp: Number(timestamp),
            latitude: 10 + index,
            longitude: 165 + index * 2,
          })),
        ));
        return;
      }
      if (response === "disconnect") {
        request.socket.destroy();
        return;
      }
      reply.writeHead(response.status, { "Content-Type": "application/json" }).end(response.body);
    });
    upstream.listen(0, "127.0.0.1");
    await once(upstream, "listening");
    const origin = `http://127.0.0.1:${(upstream.address() as AddressInfo).port}`;
    const child = spawn(process.execPath, [
      require.resolve("next/dist/bin/next"), "start", "--hostname", "127.0.0.1", "--port", "0",
    ], {
      env: {
        ...process.env,
        APOD_API_URL: `${origin}/apod/${randomUUID()}`,
        ISS_API_URL: `${origin}/iss/${randomUUID()}`,
        NEOWS_API_URL: `${origin}/neo/${randomUUID()}`,
        DONKI_GST_API_URL: `${origin}/gst/${randomUUID()}`,
        EONET_API_URL: `${origin}/eonet/${randomUUID()}`,
        NASA_API_KEY: "iss-fixture-secret",
      },
    });
    const url = new Promise<string>((resolve, reject) => {
      let output = "";
      child.on("error", reject);
      child.on("exit", () => reject(new Error(`Next exited.\n${output}`)));
      child.stderr?.on("data", (chunk) => { output += String(chunk); });
      child.stdout?.on("data", (chunk) => {
        output += String(chunk);
        const readyUrl = output.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
        if (readyUrl && output.includes("Ready in")) resolve(readyUrl);
      });
    });

    try {
      await page.route("https://gibs.earthdata.nasa.gov/**", (route) => route.fulfill({
        path: "public/assets/earth-texture.webp",
        contentType: "image/webp",
      }));
      await runTest({ url: await url, requests, reply: (next) => { response = next; } });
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

test.use({ locale, timezoneId: timeZone });

test("distinguishes HTTP, request, parse, schema, and successful no-position outcomes", async ({ page, iss }) => {
  iss.reply(json(telemetry, 201));
  await page.goto(`${iss.url}/panels/iss`);
  const panel = page.locator(panelSelector);
  const retry = panel.getByRole("button", { name: "Retry" });

  await expect(panel).toHaveAttribute("data-state", "error");
  await expect(panel.getByRole("alert")).toContainText("HTTP 201");
  await expect(panel.getByRole("alert").locator("img")).toHaveAttribute("src", /request-failed/);

  iss.reply({ body: "{", status: 200 });
  await retry.click();
  await expect(panel.getByRole("alert")).toContainText("unreadable JSON");

  iss.reply("disconnect");
  await retry.click();
  await expect(panel.getByRole("alert")).toContainText("Could not reach WhereTheISS.at");

  iss.reply(json([]));
  await retry.click();
  await expect(panel.getByRole("alert")).toContainText("unexpected response format");

  iss.reply(json({ latitude: null, longitude: null }));
  await retry.click();
  await expect(panel).toHaveAttribute("data-state", "empty");
  await expect(panel.getByText("No position", { exact: true })).toBeVisible();
  await expect(panel.getByText("Out of tracking range", { exact: true })).toBeVisible();
  await expect(panel.locator('img[src*="signal-loss"]')).toBeVisible();
  await expect(panel.getByRole("alert")).toHaveCount(0);
  await expect(panel.locator(".maplibregl-marker")).toHaveCount(0);
  await expect(retry).toHaveCount(0);
  expect(iss.requests.length).toBeGreaterThanOrEqual(5);
});

test("opens a full-size globe and keeps the ISS marker the same size when zooming", async ({ page, iss }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const imagery = page.waitForResponse((response) => response.url().includes("BlueMarble_ShadedRelief_Bathymetry") && response.ok());
  const startedAt = Date.now();
  await page.goto(`${iss.url}/?apod=2026-12-05`);
  const panel = page.locator(panelSelector);
  const canvas = panel.locator("canvas.maplibregl-canvas");
  await expect(panel).toHaveAttribute("data-state", "ready");
  await expect(panel.getByText("Daylight", { exact: true })).toBeVisible();
  await expect(panel.getByText("18.42° N")).toBeVisible();
  await expect(panel.getByText("179.25° E")).toBeVisible();
  await expect(panel.getByText("418.2 km")).toBeVisible();
  await expect(panel.getByText("27,591 km/h")).toBeVisible();
  await expect(panel.getByText("Footprint diameter", { exact: true })).toBeVisible();
  await expect(panel.getByText("4,480 km", { exact: true })).toBeVisible();
  await expect(panel.getByText("12.34° S", { exact: true })).toBeVisible();
  await expect(panel.getByText("121.21° W", { exact: true })).toBeVisible();
  const observed = panel.locator("dl time");
  const observedAt = await observed.getAttribute("datetime");
  expect(Date.parse(observedAt!)).toBeGreaterThanOrEqual(startedAt);
  expect(Date.parse(observedAt!)).toBeLessThanOrEqual(Date.now());
  await expect(observed).toHaveText(localTimestamp(observedAt!));
  await expect(canvas).toBeVisible();
  await imagery;
  await expect.poll(() => iss.requests.some((url) => url.includes("/positions?timestamps="))).toBe(true);
  const compact = await canvas.boundingBox();

  await panel.getByRole("link", { name: "ISS Tracker" }).click();
  await expect(page).toHaveURL(/\/panels\/iss\?apod=2026-12-05$/);
  await expect(panel.getByRole("heading", { level: 1, name: "ISS Tracker" })).toBeVisible();
  await expect(observed).toHaveAttribute("datetime", observedAt!);
  await expect(observed).toHaveText(localTimestamp(observedAt!));
  await expect(canvas).toBeVisible();
  const expanded = await canvas.boundingBox();
  expect(expanded!.width).toBeGreaterThan(compact!.width * 1.7);
  expect(expanded!.height).toBeGreaterThan(compact!.height * 1.7);
  expect(expanded!.height).toBeGreaterThan(600);

  const marker = panel.locator(".maplibregl-marker");
  await expect(marker).toBeVisible();
  const size = await marker.boundingBox();
  await panel.getByRole("button", { name: "Zoom in" }).click();
  await expect(marker).toBeVisible();
  await expect.poll(async () => (await marker.boundingBox())?.width).toBe(size!.width);
  await expect.poll(async () => (await marker.boundingBox())?.height).toBe(size!.height);

  await page.setViewportSize({ width: 390, height: 740 });
  await expect.poll(async () => (await canvas.boundingBox())?.width).toBeLessThan(390);
  const resized = await canvas.boundingBox();
  expect(resized!.height).toBeGreaterThan(300);
  await expect.poll(() => canvas.evaluate((node: HTMLCanvasElement) => ({
    width: node.width,
    height: node.height,
  }))).toEqual({ width: resized!.width, height: resized!.height });
  await page.getByRole("link", { name: "Back to dashboard" }).click();
  await expect(page).toHaveURL(/\/\?apod=2026-12-05$/);
});

test("keeps the most recent marker and observed trail during signal loss, then resumes live tracking", async ({ page, iss }) => {
  test.setTimeout(140_000);
  await page.clock.install();
  await page.goto(`${iss.url}/panels/iss`);
  const panel = page.locator(panelSelector);
  const marker = panel.locator(".maplibregl-marker");
  await expect(marker).toHaveAttribute("data-visibility", "daylight");

  async function refreshUntil(freshness: "stale" | "live", visibility?: string) {
    await expect.poll(async () => {
      await page.clock.fastForward(30_100);
      const rendered = panel.locator(`[data-freshness="${freshness}"]`);
      if (!visibility) return rendered.count();
      return rendered.locator(`.maplibregl-marker[data-visibility="${visibility}"]`).count();
    }, { timeout: 42_000, intervals: [2_000] }).toBe(1);
  }

  const second = { ...telemetry, longitude: -178.8, latitude: 19, visibility: "eclipsed", timestamp: telemetry.timestamp + 30 };
  iss.reply(json(second));
  await refreshUntil("live", "eclipsed");
  await expect(panel.getByText("Eclipsed", { exact: true })).toBeVisible();
  const observedAt = await panel.locator("dl time").getAttribute("datetime");

  iss.reply(json({ latitude: 91, longitude: 0 }));
  await refreshUntil("stale");
  await expect(panel).toHaveAttribute("data-state", "ready");
  await expect(panel.getByRole("status")).toContainText("Signal lost");
  await expect(panel.getByRole("status")).toContainText("Out of tracking range");
  await expect(panel.getByRole("status")).toContainText("Last known");
  const lastKnownAt = new Date(second.timestamp * 1000).toISOString();
  const lastKnown = panel.getByRole("status").locator("time");
  await expect(lastKnown).toHaveAttribute("datetime", lastKnownAt);
  await expect(lastKnown).toHaveText(localTimestamp(lastKnownAt));
  await expect(panel.locator("dl time")).toHaveAttribute("datetime", observedAt!);
  await expect(panel.locator("dl time")).toHaveText(localTimestamp(observedAt!));
  await expect(panel.getByText("19.00° N")).toBeVisible();
  await expect(panel.getByText("178.80° W")).toBeVisible();
  await expect(marker.locator("img")).toHaveAttribute("src", /signal-loss/);
  await expect(marker).toHaveCSS("opacity", "0.35");
  await expect(panel.getByRole("button", { name: "Retry" })).toHaveCount(0);

  iss.reply(json({ ...telemetry, latitude: 20, visibility: "daylight", timestamp: second.timestamp + 30 }));
  await refreshUntil("live", "daylight");
  await expect(marker).toHaveCSS("opacity", "1");
  await expect(panel.getByText("20.00° N")).toBeVisible();
  await expect(panel.getByText("Out of tracking range")).toHaveCount(0);
});

test("uses the footprint as a diameter and keeps the footprint and trail continuous at the date line", () => {
  const position = {
    latitude: telemetry.latitude,
    longitude: telemetry.longitude,
    altitudeKm: telemetry.altitude,
    velocityKph: telemetry.velocity,
    footprintDiameterKm: telemetry.footprint,
    solarLatitude: null,
    solarLongitude: null,
    observedAt: telemetry.timestamp * 1000,
    visibility: "daylight" as const,
    timestamp: telemetry.timestamp,
  };
  const [footprint] = issMapGeometry(position, []).features;
  expect(footprint.geometry.type).toBe("Polygon");
  if (footprint.geometry.type !== "Polygon") throw new Error("Expected a footprint polygon");
  const [ring] = footprint.geometry.coordinates;
  const toRadians = Math.PI / 180;
  for (const [longitude, latitude] of ring) {
    const h = Math.sin((latitude - position.latitude) * toRadians / 2) ** 2 +
      Math.cos(latitude * toRadians) * Math.cos(position.latitude * toRadians) *
      Math.sin((longitude - position.longitude) * toRadians / 2) ** 2;
    const distance = 2 * 6371.0088 * Math.asin(Math.sqrt(h));
    expect(distance).toBeCloseTo(2240, 4);
  }
  for (let index = 1; index < ring.length; index++) {
    expect(Math.abs(ring[index][0] - ring[index - 1][0])).toBeLessThan(5);
  }
  const [trail] = issMapGeometry(null, [
    { longitude: 179, latitude: 18 }, { longitude: -179, latitude: 19 },
  ]).features;
  expect(trail.geometry).toEqual({ type: "LineString", coordinates: [[179, 18], [181, 19]] });
});
