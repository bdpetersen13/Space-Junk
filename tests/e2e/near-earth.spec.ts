import { expect } from "@playwright/test";
import {
  cad60dFixture,
  cadApophisFixture,
  cadEmptyFixture,
  cadPha60dFixture,
  fireballFixture,
  sbdb2026YpFixture,
  sbdbApophisFixture,
  scoutFixture,
  sentryFixture,
} from "../fixtures/jpl/example";
import { stubEarthImagery, test } from "./support/fixtures";
import { startMockUpstream } from "./support/mock-upstream";
import { withNextApp } from "./support/next-app";
import { jplSsdReply, json } from "./support/sources";

const panel = (id: string) => `[data-panel="${id}"]:not([data-state="loading"]):visible`;

function fullJplReply(url: URL) {
  if (url.pathname.endsWith("/cad.api")) {
    if (url.searchParams.get("des") === "99942") return json(cadApophisFixture);
    if (url.searchParams.get("pha") === "true") return json(cadPha60dFixture);
    return json(cad60dFixture);
  }
  if (url.pathname.endsWith("/sentry.api")) return json(sentryFixture);
  if (url.pathname.endsWith("/scout.api")) return json(scoutFixture);
  if (url.pathname.endsWith("/fireball.api")) return json(fireballFixture);
  if (url.pathname.endsWith("/sbdb.api")) {
    const sstr = url.searchParams.get("sstr");
    if (sstr === "99942") return json(sbdbApophisFixture);
    if (sstr === "2026 YP") return json(sbdb2026YpFixture);
  }
  return jplSsdReply(url);
}

test("renders the Near-Earth console with AC-NEO-04, AC-NEO-05, AC-NEO-06, bidirectional ruler hover, and keyboard SBDB drawer", async ({
  app,
  page,
}) => {
  app.upstream.reply("/jpl/", fullJplReply);
  await stubEarthImagery(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${app.url}/consoles/near-earth`);

  // Heading and attribution footer
  await expect(page.getByRole("heading", { level: 1, name: "Near-Earth" })).toBeVisible();
  await expect(
    page.locator("main footer").getByRole("link", {
      name: "Data: NASA/JPL CNEOS and Solar System Dynamics (CAD, Sentry, Scout, Fireball, SBDB)",
    }),
  ).toBeVisible();

  // Apophis 2029 countdown & facts
  const apophis = page.locator(panel("neo-apophis"));
  await expect(apophis).toHaveAttribute("data-state", "ready");
  await expect(apophis).toContainText("21:46 TDB (≈ 21:45 UTC)");
  await expect(apophis).toContainText("inside the geostationary belt");
  await expect(apophis).toContainText("7.42 km/s relative to Earth");
  await expect(apophis).toContainText("≈ 340 m (SBDB) · H 19.09");
  await expect(apophis.getByRole("link", { name: /NASA Apophis overview/ })).toHaveAttribute(
    "href",
    "https://science.nasa.gov/solar-system/asteroids/apophis/",
  );

  // Distance ruler ticks, Apophis dashed marker, accessible table, and hover sync
  const ruler = page.locator(panel("neo-ruler"));
  await expect(ruler).toHaveAttribute("data-state", "ready");
  for (const mark of ["iss", "geo", "moon", "5ld", "10ld"]) {
    await expect(ruler.locator(`[data-reference-mark="${mark}"]`)).toBeVisible();
  }
  await expect(ruler.locator('[data-apophis-marker="true"]')).toContainText("Apophis · Apr 13, 2029");
  await expect(
    ruler.getByRole("table", { name: "Near-Earth distance ruler markers and approaches" }),
  ).toContainText("384,400 km (1 LD)");

  const overlaps = await ruler.locator("[data-ruler-label]").evaluateAll((labels) => {
    const boxes = labels.filter((label) => getComputedStyle(label).visibility === "visible")
      .map((label) => label.getBoundingClientRect());
    return boxes.flatMap((first, index) => boxes.slice(index + 1).filter((second) =>
      first.left < second.right && second.left < first.right && first.top < second.bottom && second.top < first.bottom)).length;
  });
  expect(overlaps).toBe(0);

  const rulerDot = ruler.locator('[data-ruler-des="2026 YP"]');
  await rulerDot.hover();
  const tableRow = page.locator(`${panel("neows")} tr[data-neo-des="2026 YP"]`);
  await expect(tableRow).toHaveClass(/hoveredRow/);

  // AC-NEO-04: Sentry monitored count, plain explainer, generated summary, "—" for absent ts_max, and stale obs note
  const sentry = page.locator(panel("neo-sentry"));
  await expect(sentry).toHaveAttribute("data-state", "ready");
  await expect(sentry).toContainText("2,280 objects monitored for possible future impacts");
  await expect(sentry).toContainText("values below −2 are negligible");
  await expect(sentry).toContainText(
    "Highest cumulative Palermo value right now: −0.99 (29075 (1950 DA), possible impact year 2880). None above 0.",
  );
  await expect(sentry).toContainText("1 in 5,800");
  await expect(sentry.locator('[data-torino="29075"]')).toHaveText("—");
  await expect(sentry.locator('[data-torino="101955"]')).toHaveText("—");
  await expect(sentry.locator('[data-torino="1979 XB"]')).toHaveText("0");
  await expect(sentry.getByRole("row").filter({ hasText: "1979 XB" })).toContainText(
    "few recent observations",
  );

  // AC-NEO-05: Scout unconfirmed banner, lastRun, arc & nObs, and score >= 50 default filter + Show all toggle
  const scout = page.locator(panel("neo-scout"));
  await expect(scout).toHaveAttribute("data-state", "ready");
  await expect(scout).toContainText(
    "Unconfirmed: these orbits are preliminary and often change or disappear.",
  );
  await expect(scout).toContainText("Scout run 2026-12-20 04:12");
  const a11Row = scout.getByRole("row").filter({ hasText: "A11LaYG" });
  await expect(a11Row).toContainText("17");
  await expect(a11Row).toContainText("1.4 d");
  await expect(scout.getByRole("row").filter({ hasText: "C09zLow" })).toHaveCount(0);
  await scout.getByRole("button", { name: "Show all" }).click();
  await expect(scout.getByRole("row").filter({ hasText: "C09zLow" })).toBeVisible();

  // AC-NEO-06: Fireballs located marker vs unlocated "Location not reported" with zero marker
  const fireballs = page.locator(panel("neo-fireballs"));
  await expect(fireballs).toHaveAttribute("data-state", "ready");
  await expect(fireballs).toContainText("41.8° S, 173.1° W");
  await expect(fireballs).toContainText("Location not reported");
  const markers = fireballs.locator("[data-fireball-marker]");
  const mapStatus = await fireballs.locator("[data-map-status]").getAttribute("data-map-status");
  if (mapStatus !== "unavailable") {
    await expect(markers).toHaveCount(1);
    await markers.first().focus();
    await page.keyboard.press("Enter");
    await expect(fireballs.getByRole("region", { name: "Selected fireball details" })).toContainText(
      "0.18 kt impact energy",
    );
  }

  // Keyboard SBDB drawer open & Escape close restoring focus
  const ypTrigger = page
    .locator(panel("neows"))
    .getByRole("button", { name: "2026 YP" });
  await ypTrigger.focus();
  await page.keyboard.press("Enter");

  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("Apollo-class near-Earth asteroid · Not a PHA");
  await expect(dialog).toContainText("29.405 (±0.44)");
  await expect(dialog).toContainText("0.00371 au");
  await expect(dialog).toContainText("21 over 2 days · last 2026-12-19");
  await expect(dialog).toContainText("JPL #2");
  await expect(dialog.getByRole("link", { name: /View in JPL Small-Body Database/ })).toHaveAttribute(
    "href",
    /sstr=2026%20YP/,
  );

  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(ypTrigger).toBeFocused();
});

test("validates SBDB Route Handler designations (404 without upstream call) and returns typed error JSON without throwing", async ({
  request,
}) => {
  const upstream = await startMockUpstream();
  upstream.reply("/jpl/", (url) => {
    if (url.pathname.endsWith("/sbdb.api") && url.searchParams.get("sstr") === "FAIL503") {
      return json({}, 503);
    }
    return fullJplReply(url);
  });

  try {
    await withNextApp(upstream.origin, async (origin) => {
      const badDash = await request.get(`${origin}/api/neo/sbdb/2026-YP`);
      expect(badDash.status()).toBe(404);

      const tooLong = await request.get(`${origin}/api/neo/sbdb/${"A".repeat(41)}`);
      expect(tooLong.status()).toBe(404);

      expect(
        upstream.requests("/jpl/").filter(({ url }) => url.pathname.endsWith("/sbdb.api")),
      ).toHaveLength(0);

      const upstreamFail = await request.get(`${origin}/api/neo/sbdb/FAIL503`);
      expect(upstreamFail.status()).toBe(200);
      expect(await upstreamFail.json()).toMatchObject({
        status: "error",
        kind: "http",
        detail: "JPL SSD service temporarily unavailable (HTTP 503).",
      });

      const valid = await request.get(`${origin}/api/neo/sbdb/2026%20YP`);
      expect(valid.status()).toBe(200);
      expect(await valid.json()).toMatchObject({
        status: "ready",
        data: { des: "2026 YP", orbitClassName: "Apollo" },
      });
    });
  } finally {
    await upstream.close();
  }
});

test("handles empty and error states for ruler, Apophis (missing row -> schema), Scout low-score filter, and quiet fireballs", async ({
  page,
}) => {
  // Case 1: Empty CAD, low-score Scout (< 50), empty Fireballs, missing Apophis row (-> schema)
  const upstream1 = await startMockUpstream();
  upstream1.reply("/jpl/", (url) => {
    if (url.pathname.endsWith("/cad.api")) return json(cadEmptyFixture);
    if (url.pathname.endsWith("/scout.api")) {
      return json({
        ...scoutFixture,
        count: 1,
        data: [scoutFixture.data[2]!],
      });
    }
    return jplSsdReply(url);
  });

  try {
    await withNextApp(upstream1.origin, async (origin) => {
      await page.goto(`${origin}/consoles/near-earth`);

      // Ruler draws reference marks + empty note
      const ruler = page.locator(panel("neo-ruler"));
      await expect(ruler).toHaveAttribute("data-state", "empty");
      await expect(ruler.locator('[data-reference-mark="moon"]')).toBeVisible();
      await expect(ruler).toContainText("No approaches within 10 LD in the next 60 days.");

      // Missing Apophis row -> schema error
      const apophis = page.locator(panel("neo-apophis"));
      await expect(apophis).toHaveAttribute("data-state", "error");
      await expect(apophis.locator('[data-error-kind="schema"]')).toBeVisible();

      // Scout with only < 50 object -> empty state with "No high-likelihood NEO candidates right now."
      const scout = page.locator(panel("neo-scout"));
      await expect(scout).toHaveAttribute("data-state", "empty");
      await expect(scout).toContainText("No high-likelihood NEO candidates right now.");

      // Empty fireballs -> quiet-atmosphere.png
      const fireballs = page.locator(panel("neo-fireballs"));
      await expect(fireballs).toHaveAttribute("data-state", "empty");
      await expect(fireballs).toContainText("No fireballs reported in this period.");
      await expect(fireballs.locator('img[src$="/quiet-atmosphere.png"]')).toBeVisible();
    });
  } finally {
    await upstream1.close();
  }

  // Case 2: CAD HTTP 503 -> ruler keeps reference marks and shows inline error
  const upstream2 = await startMockUpstream();
  upstream2.reply("/jpl/", json({}, 503));
  try {
    await withNextApp(upstream2.origin, async (origin) => {
      await page.goto(`${origin}/panels/neo-ruler`);
      const ruler = page.locator(panel("neo-ruler"));
      await expect(ruler).toHaveAttribute("data-state", "error");
      await expect(ruler.locator('[data-reference-mark="geo"]')).toBeVisible();
      await expect(ruler.getByRole("alert")).toContainText(
        "JPL SSD service temporarily unavailable (HTTP 503).",
      );
    });
  } finally {
    await upstream2.close();
  }
});
