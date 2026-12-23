import { expect } from "@playwright/test";
import { gpFixture, gpHeader, gpRow } from "../fixtures/celestrak/gp";
import { socratesFixture } from "../fixtures/celestrak/socrates";
import { stubEarthImagery, test } from "./support/fixtures";
import { startMockUpstream } from "./support/mock-upstream";
import { withNextApp } from "./support/next-app";
import { celestrakReply, json } from "./support/sources";

const orbitTile = '[data-panel="overview-tile-orbit"]:not([data-state="loading"]):visible';
const tiangong = '[data-panel="orbit-tiangong"]:not([data-state="loading"]):visible';
const iss = '[data-panel="iss"]:not([data-state="loading"]):visible';

const celestrakTime = new Intl.DateTimeFormat("en-US", {
  year: "numeric", month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
  hourCycle: "h23", timeZone: "UTC",
});

function socratesReply(ageMs = 0) {
  const parts = Object.fromEntries(celestrakTime.formatToParts(Date.now() - ageMs).map(({ type, value }) => [type, value]));
  const body = socratesFixture().replace(
    /Data current as of .*? UTC/,
    `Data current as of ${parts.year} ${parts.month} ${parts.day} ${parts.hour}:${parts.minute}:${parts.second} UTC`,
  );
  return { body };
}

test("the Overview shares the console’s CelesTrak queries and adds no extra feed", async ({ request }) => {
  async function read(path: string) {
    const upstream = await startMockUpstream();
    try {
      await withNextApp(upstream.origin, "fixture-secret", async (origin) => {
        await (await request.get(origin + path)).body();
      });
      return upstream.requests("/celestrak/").map(({ url }) =>
        `${url.pathname.split("/").slice(3).join("/")}${url.search}`);
    } finally {
      await upstream.close();
    }
  }
  const home = await read("/");
  const orbit = await read("/consoles/orbit");
  expect(home).toHaveLength(2);
  expect(new Set(home).size).toBe(2);
  for (const query of home) expect(orbit).toContain(query);
});

test("publishes the Orbit tile and keeps the ISS Now row on the APOD-led Overview", async ({ app, page }) => {
  app.upstream.reply("/celestrak/", (url) => {
    if (url.pathname.endsWith("/table-socrates.php")) return socratesReply();
    if (url.searchParams.get("SPECIAL") === "DECAYING") {
      return { body: [gpHeader, gpRow("FREGAT R/B", 55835)].join("\n") };
    }
    return celestrakReply(url);
  });
  app.upstream.reply("/iss/", json({ latitude: 18.42, longitude: -179.25 }));
  await page.goto(`${app.url}/?apod=2026-12-05`);
  await expect(page.locator('[data-panel="apod"]:visible')).toBeVisible();
  await expect(page.locator('[data-now-row="iss"]:visible')).toContainText("18.42° N");
  await expect(page.locator(iss)).toHaveCount(0);
  const tile = page.locator(orbitTile);
  await expect(tile).toHaveAttribute("data-state", "ready");
  await expect(tile).not.toHaveAttribute("data-freshness", "stale");
  await expect(tile).toContainText("16,954 active satellites");
  await expect(tile).toContainText("Closest approach this week: 9 m at 14.3 km/s");
  await expect(tile).toContainText("1 object may reenter soon");
  await tile.click();
  await expect(page).toHaveURL(/\/consoles\/orbit\?apod=2026-12-05$/);
  await expect(page.getByRole("link", { name: "Orbit", exact: true })).toHaveAttribute("aria-current", "page");
});

test("keeps an old SOCRATES run visible with stale styling", async ({ app, page }) => {
  app.upstream.reply("/celestrak/", (url) => url.pathname.endsWith("/table-socrates.php")
    ? socratesReply(36 * 60 * 60_000) : celestrakReply(url));
  await page.goto(app.url);
  await expect(page.locator(orbitTile)).toHaveAttribute("data-freshness", "stale");
});

test("shows the primary source’s specific failure in the Orbit tile", async ({ app, page }) => {
  app.upstream.reply("/celestrak/", (url) => url.pathname.endsWith("/table-socrates.php")
    ? { status: 403, body: "Paused" } : celestrakReply(url));
  await page.goto(app.url);
  await expect(page.locator(orbitTile)).toHaveAttribute("data-state", "error");
  await expect(page.locator(orbitTile)).toContainText("CelesTrak SOCRATES returned HTTP 403");
});

test("uses the shared stations set for computed Tiangong and the ISS predicted track", async ({ app, page }) => {
  app.upstream.reply("/celestrak/", (url) => url.searchParams.get("GROUP") === "stations"
    ? { body: gpFixture() } : celestrakReply(url));
  app.upstream.reply("/iss/", json({ latitude: 18.42, longitude: -179.25 }));
  await stubEarthImagery(page);
  await page.goto(`${app.url}/consoles/orbit`);
  await expect(page.locator(tiangong)).toHaveAttribute("data-state", "ready");
  await expect(page.locator(tiangong)).toContainText("Computed · CelesTrak GP");
  await expect(page.locator(tiangong).getByRole("img", { name: "Tiangong position (computed)" })).toBeVisible();
  await expect(page.locator(tiangong)).toContainText("Elements epoch");
  await expect(page.locator(iss).getByText("Predicted", { exact: true })).toBeVisible();
  expect(app.upstream.requests("/celestrak/").filter(({ url }) => url.searchParams.get("GROUP") === "stations")).toHaveLength(1);
});

test("distinguishes a missing Tiangong record from a station-feed error", async ({ app, page, request }) => {
  await page.goto(`${app.url}/panels/orbit-tiangong?from=orbit`);
  await expect(page.locator(tiangong)).toHaveAttribute("data-state", "empty");
  await expect(page.locator(tiangong)).toContainText("Tiangong elements not in this update");

  const upstream = await startMockUpstream();
  upstream.reply("/celestrak/", { status: 403, body: "Paused" });
  try {
    await withNextApp(upstream.origin, "fixture-secret", async (origin) => {
      const response = await request.get(`${origin}/panels/orbit-tiangong`);
      expect(await response.text()).toContain("CelesTrak GP returned HTTP 403");
    });
  } finally {
    await upstream.close();
  }
});
