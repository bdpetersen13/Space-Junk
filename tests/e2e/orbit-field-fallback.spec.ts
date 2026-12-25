import { expect } from "@playwright/test";
import { gpHeader, gpRow } from "../fixtures/celestrak/gp";
import { test } from "./support/fixtures";

function elements(objects: { id: number; name: string; epoch?: number; meanMotion?: number }[]) {
  return [gpHeader, ...objects.map(({ id, name, epoch = 0, meanMotion = 15.5 }) =>
    gpRow(name, id, new Date(Date.now() + epoch).toISOString().slice(0, -1), String(meanMotion)))].join("\n");
}

const day = 86_400_000;
const stations = [{ id: 25544, name: "ISS (ZARYA)" }, { id: 101512, name: "SHENZHOU-24", epoch: 2 * day + 3_600_000 }];
const panel = '[data-panel="orbit-field"]';

test.use({ launchOptions: {
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  args: ["--disable-webgl"],
} });

test("keeps the searchable table and opens a future-epoch six-digit object by keyboard", async ({ app, page }) => {
  app.upstream.reply("/celestrak/", (url) => ({
    body: elements(url.searchParams.get("GROUP") === "stations" ? stations : []),
  }));
  await page.goto(`${app.url}/consoles/orbit`);
  expect(await page.evaluate(() => document.createElement("canvas").getContext("webgl") === null)).toBe(true);
  const field = page.locator(panel);
  await expect(field).toHaveAttribute("data-state", "ready");
  await expect(field).toHaveAttribute("data-render", "table");
  await expect(field.getByText("The interactive globe needs WebGL.")).toBeVisible();
  const search = field.getByRole("searchbox");
  await search.fill("101512");
  await expect(field.getByRole("button", { name: "SHENZHOU-24" })).toBeVisible();
  await search.press("Enter");
  const drawer = page.getByRole("dialog", { name: "SHENZHOU-24" });
  await expect(drawer).toBeVisible();
  await expect(drawer.getByText(/NORAD 101512/)).toBeVisible();
  await expect(drawer.getByText(/UTC \(in 2 d\)/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(drawer).not.toBeVisible();
  await expect(search).toBeFocused();
});
