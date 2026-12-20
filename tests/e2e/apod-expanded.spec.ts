import { expect } from "@playwright/test";
import { imageArticle, json, test } from "../fixtures/apod";

const panelSelector = '[data-panel="apod"]:visible';

test("opens APOD from its title with larger uncropped media and the full explanation", async ({ page, apod }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const explanation = `${"A long explanation of the galaxy. ".repeat(100)}The final sentence remains readable.`;
  apod.reply(json([{ ...imageArticle, explanation }]));
  await page.route(imageArticle.hdurl, route => route.fulfill({
    path: "public/assets/observatory-background.webp", contentType: "image/webp",
  }));
  await page.goto(apod.url);
  const dashboardImage = await page.locator(panelSelector).getByRole("img").boundingBox();
  await page.getByRole("link", { name: "APOD", exact: true }).click();
  await expect(page).toHaveURL(`${apod.url}/panels/apod`);
  const panel = page.locator(panelSelector);
  await expect(panel).toHaveAttribute("data-view", "expanded");
  await expect(panel).toHaveAttribute("data-state", "ready");
  await expect(panel.getByRole("heading", { level: 1, name: "APOD", exact: true })).toBeVisible();
  await expect(panel.getByRole("heading", { level: 2, name: imageArticle.title })).toBeVisible();
  const image = panel.getByRole("img", { name: imageArticle.alt });
  const expandedImage = await image.boundingBox();
  expect(expandedImage!.width).toBeGreaterThan(dashboardImage!.width);
  expect(expandedImage!.height).toBeGreaterThan(dashboardImage!.height);
  expect(await image.evaluate(element => getComputedStyle(element).objectFit)).toBe("contain");
  const text = panel.getByRole("region", { name: "APOD explanation" });
  await expect(text).toHaveText(explanation);
  expect(await text.evaluate(element => ({
    fits: element.scrollHeight <= element.clientHeight,
    overflow: getComputedStyle(element).overflow,
  }))).toEqual({ fits: true, overflow: "visible" });
  expect(apod.requests).toHaveLength(1);
  await page.reload();
  await expect(text).toHaveText(explanation);
  expect(apod.requests).toHaveLength(1);

  await page.setViewportSize({ width: 375, height: 812 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
  expect(await text.evaluate(element => element.scrollHeight <= element.clientHeight)).toBe(true);
  await page.getByRole("link", { name: "Back to dashboard" }).click();
  await expect(page).toHaveURL(`${apod.url}/`);
  await expect(page.locator(panelSelector)).toHaveAttribute("data-view", "dashboard");
  await expect(page.locator('[data-state="placeholder"]')).toHaveCount(0);
  await expect(page.locator('[data-panel="neows"][data-state="empty"]')).toBeVisible();
  await expect(page.locator('[data-panel="donki"][data-state="empty"]')).toBeVisible();
  await expect(page.locator('[data-panel="eonet"][data-state="empty"]')).toBeVisible();
  await expect(page.locator('[data-panel="iss"][data-state="empty"]')).toBeVisible();
});

test("preserves the selected date through expansion, day navigation and return", async ({ page, apod }) => {
  apod.reply(url => {
    const code = new URL(url, "http://fixture").searchParams.get("date_from");
    const date = code === "240229" ? "2024-02-29" : "2024-03-01";
    return json([{ ...imageArticle, date }]);
  });
  await page.goto(`${apod.url}?apod=2024-03-01&other=keep`);
  await page.getByRole("link", { name: "APOD", exact: true }).click();
  await expect(page).toHaveURL(`${apod.url}/panels/apod?apod=2024-03-01&other=keep`);
  const navigation = page.locator(panelSelector).getByRole("navigation", { name: "APOD dates" });
  await expect(navigation.locator("time")).toHaveText("2024-03-01");
  await navigation.getByRole("button", { name: "Previous day" }).click();
  await expect(navigation.locator("time")).toHaveText("2024-02-29");
  await expect(page).toHaveURL(`${apod.url}/panels/apod?apod=2024-02-29&other=keep`);
  await page.getByRole("link", { name: "Back to dashboard" }).click();
  await expect(page).toHaveURL(`${apod.url}/?apod=2024-02-29&other=keep`);
  await expect(page.locator(panelSelector).getByRole("navigation").locator("time")).toHaveText("2024-02-29");
  expect(apod.requests).toHaveLength(2);
});

test("renders the empty result and archive boundary independently in the expanded page", async ({ page, apod }) => {
  apod.reply(json([]));
  await page.goto(`${apod.url}/panels/apod?apod=1995-06-16`);
  const panel = page.locator(panelSelector);
  await expect(panel).toHaveAttribute("data-view", "expanded");
  await expect(panel).toHaveAttribute("data-state", "empty");
  await expect(panel.getByRole("heading", { level: 2, name: "No picture of the day" })).toBeVisible();
  await expect(panel.getByText("NASA APOD has no article for 1995-06-16.")).toBeVisible();
  await expect(panel.getByRole("alert")).toHaveCount(0);
  await expect(panel.getByText("Start of archive")).toBeVisible();
  await expect(panel.getByRole("button", { name: "Previous day" })).toBeDisabled();
  await expect(panel.getByRole("button", { name: "Next day" })).toBeEnabled();
  await expect(page.getByRole("link", { name: "Back to dashboard" })).toBeVisible();
});

for (const { kind, response } of [
  { kind: "request", response: "disconnect" },
  { kind: "http", response: json({}, 503) },
  { kind: "rate_limit", response: json({}, 429) },
  { kind: "parse", response: { body: "{" } },
  { kind: "schema", response: json([{ title: "Incomplete" }]) },
] as const) {
  test(`keeps the expanded ${kind} failure distinct and retries the selected date`, async ({ page, apod }) => {
    apod.reply(response);
    await page.goto(`${apod.url}/?apod=2026-12-05`);
    const panel = page.locator(panelSelector);
    await expect(panel.locator("[data-error-kind]")).toHaveAttribute("data-error-kind", kind);
    const initialRequests = apod.requests.length;

    await panel.getByRole("link", { name: "APOD", exact: true }).click();
    await expect(panel).toHaveAttribute("data-view", "expanded");
    await expect(panel).toHaveAttribute("data-state", "error");
    await expect(panel.locator("[data-error-kind]")).toHaveAttribute("data-error-kind", kind);
    await expect(panel.getByRole("alert")).toBeVisible();
    await expect(panel.getByRole("alert").getByRole("heading", { level: 2 })).toBeVisible();
    await expect(panel.getByRole("navigation").locator("time")).toHaveText("2026-12-05");
    await page.reload();
    await expect(panel.locator("[data-error-kind]")).toHaveAttribute("data-error-kind", kind);
    expect(apod.requests).toHaveLength(initialRequests);

    apod.reply(json([imageArticle]));
    await panel.getByRole("button", { name: "Retry" }).click();
    await expect(panel).toHaveAttribute("data-state", "ready");
    await expect(panel.getByRole("heading", { name: imageArticle.title })).toBeVisible();
    await expect(page).toHaveURL(`${apod.url}/panels/apod?apod=2026-12-05`);
    expect(apod.requests).toHaveLength(initialRequests + 1);
  });
}

test("supports video in the expanded ready state", async ({ page, apod }) => {
  const source = "https://assets.science.nasa.gov/solar-wind.mp4";
  apod.reply(json([{
    ...imageArticle,
    media_type: "video",
    basic_html: `<video controls><source src="${source}" type="video/mp4"></video>`,
  }]));
  await page.goto(`${apod.url}/panels/apod`);
  const panel = page.locator(panelSelector);
  await expect(panel).toHaveAttribute("data-state", "ready");
  await expect(panel.getByLabel(imageArticle.title)).toHaveAttribute("src", source);
  await expect(panel.locator("video")).toHaveAttribute("controls", "");
});
