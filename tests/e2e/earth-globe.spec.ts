import { expect } from "@playwright/test";
import { gibsCapabilities } from "../fixtures/earth/gibs";
import { sampleQuakes } from "../fixtures/earth/example";
import { sourceFixture, test } from "./support/fixtures";
import { earthGibsReply, json, swpcReply } from "./support/sources";

const panelSelector = '[data-panel="earth-now"][data-state="ready"]';
const globeSelector = "[data-earth-viewport]";

test("the globe shows the reported stale imagery date and loads Blue Marble", async ({ app, page }) => {
  const staleDate = new Date(Date.now() - 5 * 86_400_000).toISOString().slice(0, 10);
  const source = sourceFixture(app, "/gibs/", ({ url }) => url.pathname);
  source.reply((url) => url.pathname.endsWith("/wmts.cgi")
    ? { body: gibsCapabilities({ truecolor: staleDate }), headers: { "Content-Type": "application/xml" } }
    : earthGibsReply(url));
  await page.goto(`${app.url}/consoles/earth`);

  const panel = page.locator(panelSelector);
  await expect(panel.getByText("Today's imagery unavailable: showing Blue Marble")).toBeVisible();
  await expect(panel.locator(globeSelector)).toHaveAttribute("data-imagery", "blue-marble");
  await panel.getByRole("button", { name: "Layers" }).click();
  await expect(panel.getByText(`Imagery date ${staleDate}`)).toBeVisible();
  await expect.poll(() => source.requests.some((path) => path.includes("BlueMarble_ShadedRelief_Bathymetry/default/"))).toBe(true);
});

test("quakes and aurora keep their own HTTP errors while imagery and natural events render", async ({ app, page }) => {
  const usgs = sourceFixture(app, "/usgs/", ({ url }) => url.pathname);
  usgs.reply(json({}, 500));
  app.upstream.reply("/swpc/", (url) => url.pathname.endsWith("ovation_aurora_latest.json") ? json({}, 503) : swpcReply(url));
  app.upstream.reply("/eonet/", json({
    type: "FeatureCollection", features: [{
      type: "Feature", geometry: { type: "Point", coordinates: [0, 0] },
      properties: {
        id: "EONET_1", title: "Fixture wildfire", date: "2026-12-20T08:00:00Z", closed: null,
        categories: [{ id: "wildfires", title: "Wildfires" }],
      },
    }],
  }));
  await page.goto(`${app.url}/consoles/earth`);
  const panel = page.locator(panelSelector);
  await expect(panel.locator(globeSelector)).toHaveAttribute("data-map-status", "ready");
  await expect(panel.locator(globeSelector)).toHaveAttribute("data-imagery", "truecolor");
  await expect(panel.locator("button[data-layer=eonet]")).toHaveAttribute("aria-label", /Fixture wildfire/);
  await panel.getByRole("button", { name: "Layers" }).click();
  await expect(panel.getByText("USGS returned HTTP 500.")).toBeVisible();
  await expect(panel.getByText("NOAA SWPC OVATION returned HTTP 503.")).toBeVisible();
  await expect(page.locator('[data-panel="earth-quakes"][data-state="error"]')).toContainText("USGS returned HTTP 500.");
  const quakeRow = panel.getByRole("listitem").filter({ has: page.getByRole("checkbox", { name: /Earthquakes/ }) });
  usgs.reply(json(sampleQuakes()));
  await quakeRow.getByRole("button", { name: "Retry" }).click();
  await expect(quakeRow).not.toContainText("USGS returned HTTP 500.");
  await expect(panel.getByText("NOAA SWPC OVATION returned HTTP 503.")).toBeVisible();
  const earthquakes = page.locator('[data-panel="earth-quakes"][data-state="ready"]');
  const quakeLink = earthquakes.getByRole("button", { name: "Banda Sea" });
  await expect(quakeLink).toBeVisible();
  await quakeRow.getByRole("checkbox").uncheck();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await quakeLink.click();
  const popup = panel.getByRole("article", { name: "Banda Sea" });
  await expect(popup).toContainText("M 6.2");
  await expect(popup.getByRole("link", { name: "USGS event" })).toBeVisible();
  await expect(quakeRow.getByRole("checkbox")).toBeChecked();
  await popup.getByRole("button", { name: "Close event details" }).press("Escape");
  await expect(popup).toHaveCount(0);
  await expect(quakeLink).toBeFocused();
});

test("globe layers persist through reload and respect the three-raster limit", async ({ app, page }) => {
  await page.goto(`${app.url}/consoles/earth?apod=2026-12-20&layers=invalid,truecolor,night,imerg`);
  const panel = page.locator(panelSelector);
  await panel.getByRole("button", { name: "Layers" }).click();
  await expect(panel.getByRole("checkbox", { name: "Natural events" })).not.toBeChecked();
  await panel.getByRole("checkbox", { name: "Place labels" }).check();
  await expect(panel.getByRole("checkbox", { name: "Precipitation (30 min)" })).not.toBeChecked();
  await expect(panel.getByText(/Precipitation \(30 min\) turned off/)).toBeVisible();
  await expect.poll(() => new URL(page.url()).searchParams.get("layers")).toBe("truecolor,night,labels");
  expect(new URL(page.url()).searchParams.get("apod")).toBe("2026-12-20");
  await page.reload();
  await panel.getByRole("button", { name: "Layers" }).click();
  await expect(panel.getByRole("checkbox", { name: "Place labels" })).toBeChecked();
  await expect(panel.getByRole("checkbox", { name: "Precipitation (30 min)" })).not.toBeChecked();
});

test("Black Marble renders with a nightside alpha mask and updates with the clock", async ({ app, page }) => {
  await page.clock.install();
  await page.addInitScript(() => {
    const putImageData = CanvasRenderingContext2D.prototype.putImageData;
    CanvasRenderingContext2D.prototype.putImageData = function (image: ImageData, x: number, y: number, ...dirty: number[]) {
      const masks = document.documentElement.dataset.nightMasks ?? "0";
      // The image protocol writes partially transparent pixels within civil twilight.
      if (image.data.some((channel, index) => index % 4 === 3 && channel > 0 && channel < 255)) {
        document.documentElement.dataset.nightTwilight = "present";
      }
      document.documentElement.dataset.nightMasks = String(Number(masks) + 1);
      Reflect.apply(putImageData, this, [image, x, y, ...dirty]);
    };
  });
  await page.goto(`${app.url}/panels/earth-now?layers=truecolor,night,terminator`);
  const panel = page.locator(panelSelector);
  await expect(panel.locator(globeSelector)).toHaveAttribute("data-map-status", "ready");
  await expect.poll(async () => Number(await page.locator("html").getAttribute("data-night-masks"))).toBeGreaterThan(0);
  await expect(page.locator("html")).toHaveAttribute("data-night-twilight", "present");
  const previous = Number(await page.locator("html").getAttribute("data-night-masks"));
  await page.clock.fastForward(61_000);
  await expect.poll(async () => Number(await page.locator("html").getAttribute("data-night-masks"))).toBeGreaterThan(previous);
});
