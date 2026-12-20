import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import type { Geometry } from "geojson";
import { expect, test as base } from "@playwright/test";

type Reply = { status: number; body: string } | "disconnect";
const json = (body: unknown, status = 200): Reply => ({ status, body: JSON.stringify(body) });
const panelSelector = '[data-panel="eonet"]:not([data-state="loading"]):visible';

function feature(id: string, title: string, category: string, categoryTitle: string, geometry: Geometry | null, date?: string) {
  return {
    type: "Feature",
    geometry,
    properties: {
      id, title, date, categories: [{ id: category, title: categoryTitle }],
      description: null, closed: null, sources: [],
      link: `https://eonet.gsfc.nasa.gov/api/v3/events/${id}/geojson`,
    },
  };
}

const wildfire = feature("EONET_01", "Harbor wildfire", "wildfires", "Wildfires",
  { type: "Point", coordinates: [-115, 32] }, "2026-12-18T14:00:00Z");
const ready = {
  type: "FeatureCollection",
  features: [
    wildfire,
    { ...wildfire, geometry: { type: "Point", coordinates: [-120, 27] },
      properties: { ...wildfire.properties, date: "2026-12-12T14:00:00Z" } },
    feature("EONET_02", "Coastal storm", "severeStorms", "Severe Storms",
      { type: "Point", coordinates: [0, 0] }, "2026-12-17T09:00:00Z"),
    feature("EONET_03", "Island volcano", "volcanoes", "Volcanoes",
      { type: "Polygon", coordinates: [[[92, 16], [94, 16], [94, 18], [92, 18], [92, 16]]] }),
    feature("EONET_04", "Iceberg A27", "seaLakeIce", "Sea and Lake Ice",
      { type: "LineString", coordinates: [[-18, -51], [-15, -53]] }),
    feature("EONET_05", "Hillside landslide", "landslides", "Landslides",
      { type: "Point", coordinates: [136, 34] }),
    ...Array.from({ length: 24 }, (_, index) => feature(
      `EONET_Extra_${index}`, `Regional natural event ${index + 1}`, "landslides", "Landslides",
      { type: "Point", coordinates: [index, 43] },
    )),
  ],
};

const test = base.extend<{ eonet: { url: string; reply: (reply: Reply) => void; requests: URL[] } }>({
  eonet: async ({ page }, runTest) => {
    let response = json(ready);
    const requests: URL[] = [];
    const upstream = createServer((request, reply) => {
      const url = new URL(request.url ?? "/", "http://fixture.local");
      if (url.pathname.startsWith("/eonet/")) {
        requests.push(url);
        if (response === "disconnect") {
          request.socket.destroy();
          return;
        }
        reply.writeHead(response.status, { "Content-Type": "application/json" }).end(response.body);
        return;
      }
      const body = url.pathname.startsWith("/iss/") ? "{}"
        : url.pathname.startsWith("/neo/") ? '{"element_count":0,"near_earth_objects":{}}' : "[]";
      reply.writeHead(200, { "Content-Type": "application/json" }).end(body);
    });
    upstream.listen(0, "127.0.0.1");
    await once(upstream, "listening");
    const origin = `http://127.0.0.1:${(upstream.address() as AddressInfo).port}`;
    const child = spawn(process.execPath, [
      require.resolve("next/dist/bin/next"), "start", "--hostname", "127.0.0.1", "--port", "0",
    ], {
      env: {
        ...process.env,
        NASA_API_KEY: "eonet-fixture-key",
        EONET_API_URL: `${origin}/eonet/${randomUUID()}/events/geojson`,
        APOD_API_URL: `${origin}/apod/${randomUUID()}`,
        NEOWS_API_URL: `${origin}/neo/${randomUUID()}`,
        ISS_API_URL: `${origin}/iss/${randomUUID()}`,
        DONKI_GST_API_URL: `${origin}/gst/${randomUUID()}`,
      },
    });

    try {
      const url = await new Promise<string>((resolve, reject) => {
        let output = "";
        const timer = setTimeout(() => reject(new Error(`Next did not start.\n${output}`)), 15_000);
        child.once("error", (error) => { clearTimeout(timer); reject(error); });
        child.once("exit", () => { clearTimeout(timer); reject(new Error(`Next exited.\n${output}`)); });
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
      await page.route("https://gibs.earthdata.nasa.gov/**", (route) => route.fulfill({
        path: "public/assets/earth-texture.webp", contentType: "image/webp",
      }));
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

test("opens a single event's details from the expanded globe and restores the full map when closed", async ({ page, eonet }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`${eonet.url}/?apod=2026-12-05`);
  const panel = page.locator(panelSelector);
  await expect(panel).toHaveAttribute("data-state", "ready");
  await expect(panel.getByText("29 active events")).toBeVisible();
  const map = panel.locator("canvas.maplibregl-canvas");
  await expect(map).toBeVisible();
  await expect(map).toHaveAccessibleName("Interactive world map of open Earth events");
  await expect(panel.locator('[data-map-status="ready"]')).toBeVisible();
  const compact = (await map.boundingBox())!;

  const chooser = panel.getByLabel("Show active event");
  await expect(chooser.getByRole("option", { name: "Harbor wildfire" })).toHaveCount(1);
  await chooser.selectOption({ label: "Harbor wildfire" });
  await expect(panel.locator("time")).toHaveAttribute("datetime", "2026-12-18T14:00:00.000Z");
  await chooser.selectOption("");
  await expect(async () => {
    await map.click();
    await expect(chooser).toHaveValue("EONET_01", { timeout: 500 });
  }).toPass({ timeout: 5_000 });
  expect(eonet.requests).toHaveLength(1);
  const query = eonet.requests[0].searchParams;
  expect(query.get("status")).toBe("open");
  expect(query.get("days")).toBe("30");
  expect(query.get("limit")).toBe("50");
  expect(query.has("api_key")).toBe(false);

  await panel.getByRole("link", { name: "Earth Events" }).click();
  await expect(page).toHaveURL(/\/panels\/eonet\?apod=2026-12-05$/);
  await expect(panel.getByRole("heading", { name: "Earth Events", level: 1 })).toBeVisible();
  await expect(map).toBeVisible();
  await expect(map).toHaveAccessibleName("Interactive Earth globe of open events");
  await expect(panel.locator('[data-map-status="ready"]')).toBeVisible();
  const expanded = (await map.boundingBox())!;
  expect(expanded.width).toBeGreaterThan(compact.width);
  expect(expanded.height).toBeGreaterThan(compact.height * 1.5);
  expect(expanded.height).toBeLessThan(900);

  const details = panel.getByRole("complementary", { name: "Earth event details" });
  await expect(details).toHaveCount(0);
  await expect(panel.getByRole("list", { name: "Active events" })).toHaveCount(0);
  await expect(async () => {
    await map.click();
    await expect(details.getByRole("heading", { name: "Coastal storm", level: 2 })).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 5_000 });
  await expect(details.locator("time")).toHaveAttribute("datetime", "2026-12-17T09:00:00.000Z");
  await expect(details.getByRole("link", { name: "View source" })).toHaveAttribute("href", /EONET_02\/geojson$/);
  await expect.poll(async () => (await map.boundingBox())!.width).toBeLessThan(expanded.width);

  await chooser.focus();
  await expect(chooser).toBeFocused();
  await chooser.selectOption({ label: "Hillside landslide" });
  await expect(details.getByRole("heading", { name: "Hillside landslide", level: 2 })).toBeVisible();
  await expect(details.getByText("Coastal storm")).toHaveCount(0);
  await expect(details.getByRole("heading")).toHaveCount(1);
  await details.getByRole("button", { name: "Close event details" }).press("Enter");
  await expect(details).toHaveCount(0);
  await expect(map).toBeFocused();
  await expect.poll(async () => (await map.boundingBox())!.width).toBe(expanded.width);
  expect(eonet.requests).toHaveLength(1);

  await page.setViewportSize({ width: 390, height: 740 });
  await chooser.focus();
  await chooser.selectOption({ label: "Island volcano" });
  await expect(details.getByRole("heading", { name: "Island volcano" })).toBeVisible();
  expect((await details.boundingBox())!.y).toBeGreaterThan((await map.boundingBox())!.y);
  expect(await page.locator("body").evaluate((body) => body.scrollWidth)).toBe(390);
  await page.getByRole("link", { name: "Back to dashboard" }).click();
  await expect(page).toHaveURL(/\/\?apod=2026-12-05$/);
});

test("shows the Earth Events patch for a successful empty feed", async ({ page, eonet }) => {
  eonet.reply(json({ type: "FeatureCollection", features: [] }));
  await page.goto(`${eonet.url}/panels/eonet`);
  const panel = page.locator(panelSelector);
  await expect(panel).toHaveAttribute("data-state", "empty");
  await expect(panel.getByRole("status")).toContainText("No open events to map");
  await expect(panel.locator('img[src$="/earth-events.webp"]')).toBeVisible();
  await expect(panel.getByRole("alert")).toHaveCount(0);
  await expect(panel.locator("canvas")).toHaveCount(0);
});

test("keeps HTTP, parse, schema, and request failures distinct from valid unmappable data", async ({ page, eonet }) => {
  eonet.reply(json({}, 503));
  await page.goto(`${eonet.url}/panels/eonet`);
  const panel = page.locator(panelSelector);
  const alert = panel.getByRole("alert");
  const retry = panel.getByRole("button", { name: "Retry" });
  await expect(alert).toContainText("HTTP 503");
  eonet.reply({ status: 200, body: "{" });
  await retry.click();
  await expect(alert).toContainText("unreadable JSON");
  eonet.reply(json({ type: "FeatureCollection", events: [] }));
  await retry.click();
  await expect(panel.locator('[data-error-kind="schema"]')).toBeVisible();
  eonet.reply("disconnect");
  await retry.click();
  await expect(alert).toContainText("Could not reach NASA EONET");
  eonet.reply(json({ type: "FeatureCollection", features: [feature("EONET_06", "Reported event", "wildfires", "Wildfires", null)] }));
  await retry.click();
  await expect(panel).toHaveAttribute("data-state", "empty");
  await expect(alert).toHaveCount(0);
});
