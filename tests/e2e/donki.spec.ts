import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { expect, test as base } from "@playwright/test";

type Reply = { status: number; body: string } | "disconnect";
const json = (body: unknown, status = 200): Reply => ({ status, body: JSON.stringify(body) });
const panelSelector = '[data-panel="donki"]:not([data-state="loading"]):visible';

function observation(kpIndex: number, hoursAgo: number) {
  return { kpIndex, observedTime: new Date(Date.now() - hoursAgo * 3_600_000).toISOString(), source: "NOAA" };
}

const test = base.extend<{ gst: { url: string; reply: (reply: Reply) => void; requests: URL[] } }>({
  gst: async ({}, runTest) => {
    let response = json([]);
    const requests: URL[] = [];
    const upstream = createServer((request, reply) => {
      const url = new URL(request.url ?? "/", "http://fixture.local");
      if (url.pathname.startsWith("/gst/")) {
        requests.push(url);
        if (response === "disconnect") {
          request.socket.destroy();
          return;
        }
        reply.writeHead(response.status, { "Content-Type": "application/json" }).end(response.body);
        return;
      }
      const body = url.pathname.startsWith("/iss/") ? "{}"
        : url.pathname.startsWith("/neo/") ? '{"element_count":0,"near_earth_objects":{}}'
        : url.pathname.startsWith("/eonet/") ? '{"type":"FeatureCollection","features":[]}' : "[]";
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
        NASA_API_KEY: "gst-fixture-key",
        DONKI_GST_API_URL: `${origin}/gst/${randomUUID()}`,
        EONET_API_URL: `${origin}/eonet/${randomUUID()}`,
        APOD_API_URL: `${origin}/apod/${randomUUID()}`,
        NEOWS_API_URL: `${origin}/neo/${randomUUID()}`,
        ISS_API_URL: `${origin}/iss/${randomUUID()}`,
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
          const ready = output.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
          if (ready && output.includes("Ready in")) {
            clearTimeout(timer);
            resolve(ready);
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

test("uses the newest observed Kp across GST records and shares it with the expanded view", async ({ page, gst }) => {
  const latest = observation(3.33, 1);
  const older = observation(7.67, 3);
  const oldest = observation(6, 5);
  gst.reply(json([{ allKpIndex: [older] }, { allKpIndex: [latest, oldest, older] }]));

  await page.setViewportSize({ width: 1440, height: 940 });
  await page.goto(`${gst.url}/?apod=2026-12-05`);
  const panel = page.locator(panelSelector);
  await expect(panel).toHaveAttribute("data-state", "ready");
  await expect(panel.getByRole("heading", { name: "Quiet" })).toBeVisible();
  await expect(panel.locator('[data-gauge][data-band="quiet"]')).toBeVisible();
  await expect(panel.getByRole("img", { name: "Kp index 3.33 out of 9" })).toBeVisible();
  await expect(panel.locator("time")).toHaveAttribute("datetime", latest.observedTime);
  expect(gst.requests).toHaveLength(1);
  const query = gst.requests[0].searchParams;
  expect(query.has("api_key")).toBe(false);
  expect(Date.parse(query.get("endDate")!) - Date.parse(query.get("startDate")!)).toBe(29 * 86_400_000);

  await panel.getByRole("link", { name: "Space Weather" }).click();
  await expect(page).toHaveURL(/\/panels\/donki\?apod=2026-12-05$/);
  await expect(panel.getByRole("heading", { level: 1, name: "Space Weather" })).toBeVisible();
  await expect(panel.getByRole("img", { name: "Kp index 3.33 out of 9" })).toBeVisible();
  const earlierReadings = panel.getByRole("table", { name: "Earlier Kp observations" });
  await expect(earlierReadings.getByRole("row")).toHaveCount(3);
  await expect(earlierReadings.getByRole("cell", { name: "7.67", exact: true })).toBeVisible();
  expect(gst.requests).toHaveLength(1);

  await page.setViewportSize({ width: 390, height: 740 });
  expect(await page.locator("body").evaluate((body) => body.scrollWidth)).toBe(390);
  await page.getByRole("link", { name: "Back to dashboard" }).click();
  await expect(page).toHaveURL(/\/\?apod=2026-12-05$/);
});

for (const { kp, band, title } of [
  { kp: 3.67, band: "active", title: "Active" },
  { kp: 5.67, band: "active", title: "Active" },
  { kp: 6, band: "storm", title: "Storm" },
]) {
  test(`renders Kp ${kp} in the ${band} band`, async ({ page, gst }) => {
    gst.reply(json([{ allKpIndex: [observation(kp, 1)] }]));
    await page.goto(`${gst.url}/panels/donki`);
    const panel = page.locator(panelSelector);
    await expect(panel).toHaveAttribute("data-state", "ready");
    await expect(panel.getByRole("heading", { name: title, exact: true })).toBeVisible();
    await expect(panel.locator(`[data-gauge][data-band="${band}"]`)).toBeVisible();
    await expect(panel.getByRole("img", { name: `Kp index ${kp} out of 9` })).toBeVisible();
  });
}

test("shows the last observed storm reading with a fully muted gauge after six hours", async ({ page, gst }) => {
  const last = observation(8.33, 6.1);
  gst.reply(json([{ allKpIndex: [last] }]));
  await page.goto(`${gst.url}/panels/donki`);
  const panel = page.locator(panelSelector);
  await expect(panel).toHaveAttribute("data-state", "ready");
  await expect(panel.locator('[data-freshness="stale"]')).toBeVisible();
  await expect(panel.getByRole("heading", { name: "Stale data" })).toBeVisible();
  await expect(panel.getByText("Last observed", { exact: true })).toBeVisible();
  await expect(panel.locator("time")).toHaveAttribute("datetime", last.observedTime);
  await expect(panel.locator('img[src$="/stale-data.png"]')).toBeVisible();
  const arcStrokes = await panel.locator("[data-arc-band]").evaluateAll(
    (arcs) => arcs.map((arc) => getComputedStyle(arc).stroke),
  );
  expect(arcStrokes).toHaveLength(3);
  expect(new Set(arcStrokes).size).toBe(1);
});

test("keeps empty quiet, malformed records, parsing, HTTP, and request failures distinct", async ({ page, gst }) => {
  gst.reply(json([], 503));
  await page.goto(`${gst.url}/panels/donki`);
  const panel = page.locator(panelSelector);
  const retry = panel.getByRole("button", { name: "Retry" });
  const alert = panel.getByRole("alert");
  await expect(panel).toHaveAttribute("data-state", "error");
  await expect(alert).toContainText("HTTP 503");

  gst.reply({ status: 200, body: "{" });
  await retry.click();
  await expect(alert).toContainText("unreadable JSON");

  gst.reply(json([{ allKpIndex: [] }]));
  await retry.click();
  await expect(panel.locator('[data-error-kind="schema"]')).toBeVisible();

  gst.reply("disconnect");
  await retry.click();
  await expect(alert).toContainText("Could not reach NASA DONKI GST");

  gst.reply(json([]));
  await retry.click();
  await expect(panel).toHaveAttribute("data-state", "empty");
  await expect(panel.getByRole("heading", { name: "Quiet" })).toBeVisible();
  await expect(panel.getByText("No geomagnetic storms reported in the last 30 days.")).toBeVisible();
  await expect(panel.getByRole("img", { name: "Kp index unavailable" })).toBeVisible();
  await expect(panel.locator("time")).toHaveCount(0);
  await expect(alert).toHaveCount(0);
});
