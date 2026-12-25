import { expect } from "@playwright/test";
import {
  cad60dFixture,
  cadApophisFixture,
  cadEmptyFixture,
  cadFields,
  cadPha60dFixture,
  makeReorderedCadFixture,
} from "../fixtures/jpl/example";
import { sourceFixture, test as base, type Fixture } from "./support/fixtures";
import { startMockUpstream } from "./support/mock-upstream";
import { withNextApp } from "./support/next-app";
import { jplSsdReply, json } from "./support/sources";

const panelSelector = '[data-panel="neows"]:not([data-state="loading"]):visible';

function cadReplyWith(mainFixture: unknown, phaReply = json(cadPha60dFixture)) {
  return (url: URL) => {
    if (!url.pathname.endsWith("/cad.api")) return jplSsdReply(url);
    if (url.searchParams.get("des") === "99942") return json(cadApophisFixture);
    if (url.searchParams.get("pha") === "true") return phaReply;
    return json(mainFixture);
  };
}

function makeLargeCadFixture(total: number) {
  const baseRow = cad60dFixture.data[0]!;
  return {
    signature: cad60dFixture.signature,
    count: total,
    fields: [...cadFields],
    data: Array.from({ length: total }, (_, index) => {
      const copy = [...baseRow];
      copy[0] = `2026 YP${index + 1}`;
      copy[3] = `2026-Dec-${String(21 + (index % 8)).padStart(2, "0")} 10:02`;
      copy[4] = (0.003 + index * 0.001).toFixed(6);
      copy[5] = (0.0029 + index * 0.001).toFixed(6);
      copy[6] = (0.0031 + index * 0.001).toFixed(6);
      copy[13] = `   (2026 YP${index + 1})`;
      return copy;
    }),
  };
}

const test = base.extend<{ jpl: Fixture<URL> }>({
  jpl: async ({ app }, runTest) => {
    const fixture = sourceFixture(app, "/jpl/", ({ url }) => url);
    fixture.reply(cadReplyWith(cad60dFixture));
    await runTest(fixture);
  },
});

test("AC-NEO-01, AC-NEO-03, AC-NEO-07: renders keyless JPL CAD close approaches, TDB≈UTC, PHA chips, and expanded measurements", async ({
  page,
  jpl,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${jpl.url}/consoles/near-earth?apod=2026-12-05`);

  const panel = page.locator(panelSelector);
  await expect(panel).toHaveAttribute("data-state", "ready");
  await expect(panel.getByRole("heading", { name: "Close approaches" })).toBeVisible();
  await expect(panel.getByText("Next 60 days · within 10 LD")).toBeVisible();
  await expect(panel.getByText("3 objects")).toBeVisible();

  // AC-NEO-03: 2026-Dec-27 10:02 TDB -> Dec 27 10:01 ≈UTC with TDB tooltip
  const ypRow = panel.getByRole("row").filter({ hasText: "2026 YP" });
  await expect(ypRow).toContainText("Dec 27 10:01 ≈UTC");
  await expect(ypRow.locator("time")).toHaveAttribute(
    "title",
    /JPL reports TDB.*about 69 seconds ahead of UTC/,
  );
  await expect(ypRow).toContainText("1.41 LD");
  await expect(ypRow).toContainText("543,000 km");
  await expect(ypRow).toContainText("~3.5–7.8 m");
  await expect(ypRow).toContainText("est.");
  await expect(ypRow.getByText("PHA", { exact: true })).toHaveCount(0);

  // Wide uncertainty row (>10% band) gets inline ±
  const xp5Row = panel.getByRole("row").filter({ hasText: "2026 XP5" });
  await expect(xp5Row).toContainText("2.17 LD ±");

  // AC-NEO-07: Only 2020 OP3 has the PHA chip; measured diameter shown
  const op3Row = panel.getByRole("row").filter({ hasText: "2020 OP3" });
  await expect(op3Row.getByText("PHA", { exact: true })).toBeVisible();
  await expect(op3Row).toContainText("185 m");
  await expect(op3Row).toContainText("measured");

  // AC-NEO-01: No request contains api_key or /neo/rest/; CAD calls hit /cad.api only
  const cadRequests = jpl.requests.filter((u) => u.pathname.endsWith("/cad.api"));
  expect(cadRequests.length).toBeGreaterThanOrEqual(2);
  for (const reqUrl of jpl.requests) {
    expect(reqUrl.searchParams.has("api_key")).toBe(false);
    expect(reqUrl.pathname).not.toContain("/neo/rest/");
  }

  // Sort by distance puts 2026 YP (1.41 LD) first, 2026 XP5 (2.17 LD) second
  await panel.getByRole("button", { name: "Distance" }).click();
  await expect(panel.locator("thead th").nth(2)).toHaveAttribute("aria-sort", "ascending");

  // Open expanded view and preserve ?apod=2026-12-05
  await panel.getByRole("link", { name: "Close approaches" }).click();
  await expect(page).toHaveURL(/\/panels\/neows\?apod=2026-12-05&from=near-earth$/);
  await expect(panel.getByRole("heading", { name: "Close approaches", level: 1 })).toBeVisible();
  await expect(panel).toContainText("1.40–1.42 LD");
  await expect(panel).toContainText("2.11 km/s");
  await expect(panel).toContainText("00:32");

  // Mobile viewport check: no horizontal page overflow
  await page.setViewportSize({ width: 390, height: 740 });
  expect(await page.locator("body").evaluate((body) => body.scrollWidth)).toBe(390);
  await page.getByRole("link", { name: "Back to Near-Earth" }).click();
  await expect(page).toHaveURL(/\/consoles\/near-earth\?apod=2026-12-05&from=near-earth$/);
});

test("AC-NEO-02 & AC-NEO-07: reads reordered CAD columns by name and degrades gracefully when PHA call fails", async ({
  page,
  jpl,
}) => {
  // Reordered fields + HTTP 500 on pha=true
  jpl.reply(cadReplyWith(makeReorderedCadFixture(), json({}, 500)));
  await page.goto(`${jpl.url}/panels/neows`);
  const panel = page.locator(panelSelector);
  await expect(panel).toHaveAttribute("data-state", "ready");
  await expect(panel.getByRole("row").filter({ hasText: "2026 YP" })).toContainText("1.41 LD");
  await expect(panel.getByText("PHA", { exact: true })).toHaveCount(0);
  await expect(panel.getByText("PHA flags unavailable")).toBeVisible();
});

test("caps compact preview at 5 rows and shows all rows in expanded view using the shared cache", async ({
  page,
  jpl,
}) => {
  jpl.reply(cadReplyWith(makeLargeCadFixture(8)));
  await page.goto(`${jpl.url}/consoles/near-earth?apod=2026-12-05`);
  const compactPanel = page.locator(panelSelector);
  await expect(compactPanel).toHaveAttribute("data-state", "ready");
  await expect(compactPanel.locator("tbody tr")).toHaveCount(5);
  const moreLink = compactPanel.getByRole("link", { name: "+3 more in expanded view" });
  await expect(moreLink).toBeVisible();
  await moreLink.click();
  await expect(page).toHaveURL(/\/panels\/neows\?apod=2026-12-05&from=near-earth$/);
  await expect(page.locator(panelSelector).locator("tbody tr")).toHaveCount(8);
});

test("keeps JPL HTTP 429 rate-limit, 503 maintenance, parse, schema, request, and empty states distinct", async ({
  page,
  jpl,
}) => {
  const reset = new Date(Math.floor((Date.now() + 600_000) / 1000) * 1000);
  jpl.reply(json({}, 429, { "Retry-After": reset.toUTCString() }));
  await page.goto(`${jpl.url}/panels/neows`);
  const panel = page.locator(panelSelector);
  const retry = panel.getByRole("button", { name: "Retry" });

  await expect(panel).toHaveAttribute("data-state", "error");
  await expect(panel.locator('[data-error-kind="rate_limit"]')).toBeVisible();
  await expect(panel.getByRole("alert")).toContainText("JPL rate limit reached");
  await expect(panel.getByRole("alert")).toContainText("Resets at");
  await expect(panel.getByRole("alert").locator("time")).toHaveAttribute("datetime", reset.toISOString());
  await expect(panel.locator('img[src$="/rate-limit.png"]')).toBeVisible();
  await expect(panel.getByText(/No asteroids predicted/)).toHaveCount(0);

  // HTTP 503 -> JPL SSD service temporarily unavailable (HTTP 503)
  jpl.reply(json({}, 503));
  await retry.click();
  await expect(panel).toHaveAttribute("data-state", "error");
  await expect(panel.getByRole("alert")).toContainText(
    "JPL SSD service temporarily unavailable (HTTP 503).",
  );

  // Unreadable JSON -> parse
  jpl.reply({ status: 200, body: "{" });
  await retry.click();
  await expect(panel.getByRole("alert")).toContainText("unreadable JSON");

  // count > 0 without fields -> schema
  jpl.reply(json({ signature: cadEmptyFixture.signature, count: 2 }));
  await retry.click();
  await expect(panel.getByRole("alert")).toContainText("unexpected response format");

  // Disconnect -> request
  jpl.reply("disconnect");
  await retry.click();
  await expect(panel.getByRole("alert")).toContainText("Could not reach JPL");

  // count: 0 -> empty
  jpl.reply(cadReplyWith(cadEmptyFixture));
  await retry.click();
  await expect(panel).toHaveAttribute("data-state", "empty");
  await expect(
    panel.getByText("No asteroids predicted within 10 lunar distances in the next 60 days."),
  ).toBeVisible();
  await expect(panel.locator('img[src$="/all-clear.png"]')).toBeVisible();
  await expect(panel.getByRole("alert")).toHaveCount(0);
});

test("loads Overview and Near-Earth with an empty server environment and zero credentials", async ({
  page,
}) => {
  const upstream = await startMockUpstream();
  upstream.reply("/jpl/", cadReplyWith(cad60dFixture));
  try {
    await withNextApp(
      upstream.origin,
      async (origin) => {
        const homeRes = await page.goto(origin);
        const homeHtml = (await homeRes?.text()) ?? "";
        expect(homeHtml).not.toContain("credentials are missing");
        await expect(page.locator('[data-state="error"]')).toHaveCount(0);

        const neoRes = await page.goto(`${origin}/consoles/near-earth`);
        const neoHtml = (await neoRes?.text()) ?? "";
        expect(neoHtml).not.toContain("credentials are missing");
        await expect(page.locator(panelSelector)).toHaveAttribute("data-state", "ready");
        await expect(page.locator('[data-state="error"]')).toHaveCount(0);
      },
      { emptyEnv: true },
    );
  } finally {
    await upstream.close();
  }
});
