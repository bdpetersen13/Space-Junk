import { expect } from "@playwright/test";
import { swpcProduct } from "../fixtures/swpc/products";
import { stubEarthImagery, test } from "./support/fixtures";
import { json, sources, swpcReply } from "./support/sources";

const ovationPath = "json/ovation_aurora_latest.json";
const northPath = "/images/animations/ovation/north/latest.jpg";
const southPath = "/images/animations/ovation/south/latest.jpg";

test("keeps the globe and North/South controls for a valid, quiet aurora grid", async ({ page, app }) => {
  await stubEarthImagery(page);
  app.upstream.reply("/swpc/", (url) => url.pathname.endsWith(ovationPath)
    ? json({ ...swpcProduct(ovationPath) as object, coordinates: [[181, 67, 2], [34, -69, 0]] })
    : swpcReply(url));

  await page.goto(`${app.url}/consoles/sun`);
  const panel = page.locator('[data-panel="sun-aurora"]:visible');
  await expect(panel).toHaveAttribute("data-state", "empty");
  await expect(panel.getByText("Aurora activity is low right now.")).toBeVisible();
  await expect(panel.locator("canvas.maplibregl-canvas")).toHaveAccessibleName(/Interactive Earth globe/);
  const map = panel.locator('[data-map-status="ready"] .maplibregl-map');
  await expect(map).toBeVisible();
  expect((await map.boundingBox())?.height).toBeGreaterThanOrEqual(200);
  const south = panel.getByRole("button", { name: "South" });
  await south.click();
  await expect(south).toHaveAttribute("aria-pressed", "true");
  await expect(panel.locator('[data-hemisphere="south"]')).toBeVisible();
});

test("shows the NOAA image and grid error together and can retry the grid", async ({ page, app }) => {
  let recovered = false;
  await stubEarthImagery(page);
  app.upstream.reply("/swpc/", (url) => {
    if (url.pathname.endsWith(ovationPath) && !recovered) return json({}, 503);
    if (url.pathname.endsWith(southPath)) return json({}, 404);
    return swpcReply(url);
  });

  await page.goto(`${app.url}/panels/sun-aurora?from=sun`);
  const panel = page.locator('[data-panel="sun-aurora"]:visible');
  await expect(panel).toHaveAttribute("data-state", "ready");
  await expect(panel.getByText("Image fallback · NOAA SWPC OVATION")).toBeVisible();
  await expect(panel.getByRole("img", { name: /Northern Hemisphere/ })).toHaveAttribute("src", new RegExp(`${northPath}$`));
  await expect(panel.locator("[data-error-kind]")).toHaveAttribute("data-error-kind", "http");
  await expect(panel.getByText("NOAA SWPC OVATION returned HTTP 503.")).toBeVisible();

  await panel.getByRole("button", { name: "South" }).click();
  await expect(panel).toHaveAttribute("data-state", "error");
  await expect(panel.getByText("The southern NOAA forecast image is unavailable.")).toBeVisible();

  recovered = true;
  await panel.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(panel).toHaveAttribute("data-state", "ready");
  await expect(panel.locator('[data-map-status="ready"]')).toBeVisible();
  await expect(panel.getByText("Forecast aurora intensity")).toBeVisible();
  await expect(panel.getByText(/equatorward of the oval/)).toBeVisible();
  expect(app.upstream.requests("/swpc/").filter(({ url }) => url.pathname.endsWith(ovationPath))).toHaveLength(2);
});

test("shows the unavailable solar image, switches tabs with the keyboard, and retries the same image", async ({ page, app }) => {
  const image = sources.find(({ prefix }) => prefix === "/sdo/")!.defaultReply;
  let available = false;
  app.upstream.reply("/sdo/", (url) => {
    if (!available && url.pathname.endsWith("latest_1024_0193.jpg")) return json({}, 404, { "Cache-Control": "no-store" });
    return typeof image === "function" ? image(url) : image;
  });

  await page.goto(`${app.url}/panels/sun-imagery?from=sun`);
  const panel = page.locator('[data-panel="sun-imagery"]:visible');
  await expect(panel).toHaveAttribute("data-state", "error");
  await expect(panel.getByText("SDO image unavailable")).toBeVisible();
  const first = panel.getByRole("tab", { name: "AIA 193 Å" });
  await first.focus();
  await first.press("ArrowRight");
  const second = panel.getByRole("tab", { name: "AIA 171 Å" });
  await expect(second).toBeFocused();
  await expect(second).toHaveAttribute("aria-selected", "true");
  await expect(panel).toHaveAttribute("data-state", "ready");
  await expect(panel.getByText("Latest available image")).toBeVisible();
  await expect(panel.getByRole("img")).toHaveAttribute("src", /latest_1024_0171\.jpg\?t=\d+$/);

  await second.press("End");
  await expect(panel.getByRole("tab", { name: "LASCO C3" })).toBeFocused();
  await expect(panel).toHaveAttribute("data-state", "ready");
  await expect(panel.getByText("Image: SOHO/LASCO (ESA & NASA)")).toBeVisible();
  await expect(panel.getByRole("img")).toHaveAttribute("src", /\/soho\/[^/]+\/c3\/1024\/latest\.jpg\?t=\d+$/);

  await page.keyboard.press("Home");
  await expect(panel).toHaveAttribute("data-state", "error");
  available = true;
  await panel.getByRole("link", { name: "Retry image" }).click();
  await expect(panel).toHaveAttribute("data-state", "ready");
  await expect(panel.getByRole("img")).toHaveAttribute("src", /latest_1024_0193\.jpg\?t=\d+&retry=1$/);
  const requests = app.upstream.requests("/sdo/").filter(({ url }) => url.pathname.endsWith("latest_1024_0193.jpg"));
  expect(requests.filter(({ url }) => url.searchParams.has("retry"))).toHaveLength(1);
  expect(new Set(requests.map(({ url }) => url.searchParams.get("t"))).size).toBe(1);
});
