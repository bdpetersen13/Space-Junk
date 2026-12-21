import { expect } from "@playwright/test";
import { imageArticle, json, test } from "../fixtures/apod";

const panelSelector = '[data-panel="apod"]:visible';

test("renders the APOD hero in the Overview and caches repeat visits", async ({ page, apod }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.route(imageArticle.hdurl, (route) =>
    route.fulfill({ path: "public/assets/observatory-background.webp", contentType: "image/webp" }),
  );
  const response = await page.goto(apod.url);
  const panel = page.locator(panelSelector);

  await expect(panel).toHaveAttribute("data-state", "ready");
  await expect(panel.getByRole("heading", { name: imageArticle.title })).toBeVisible();
  await expect(panel.getByRole("img", { name: imageArticle.alt })).toBeVisible();
  await expect(panel.getByText("M101 is a spiral galaxy in Ursa Major.")).toBeVisible();
  await expect(panel.getByRole("link", { name: "Open on NASA" })).toHaveAttribute("href", imageArticle.permalink);
  await expect(page.locator('[data-state="placeholder"]')).toHaveCount(0);
  await expect(page.locator('[data-panel="neows"][data-state="empty"]')).toBeVisible();
  await expect(page.locator('[data-panel="donki"][data-state="empty"]')).toBeVisible();
  await expect(page.locator('[data-panel="eonet"][data-state="empty"]')).toBeVisible();
  await expect(page.locator('[data-panel="iss"][data-state="empty"]')).toBeVisible();
  expect(await response?.text()).not.toContain("fixture-secret");
  expect(apod.requests).toHaveLength(1);
  expect(apod.requests[0]).toMatch(/\?per_page=1$/);

  const desktop = await panel.boundingBox();
  const topRight = await page.locator('[data-panel="overview-now"]').boundingBox();
  expect(topRight!.x).toBeGreaterThan(desktop!.x + desktop!.width);
  expect(topRight!.y).toBe(desktop!.y);

  await page.reload();
  await expect(panel).toHaveAttribute("data-state", "ready");
  expect(apod.requests).toHaveLength(1);

  await page.setViewportSize({ width: 1000, height: 800 });
  const tablet = await panel.boundingBox();
  expect(tablet!.width).toBeGreaterThan(900);

  await page.setViewportSize({ width: 375, height: 812 });
  const mobileMedia = await panel.getByRole("img").boundingBox();
  const mobileTitle = await panel.getByRole("heading", { name: imageArticle.title }).boundingBox();
  expect(mobileTitle!.y).toBeGreaterThan(mobileMedia!.y + mobileMedia!.height);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
});

test("renders MP4 controls and keeps the article link", async ({ page, apod }) => {
  const source = "https://assets.science.nasa.gov/solar-wind.mp4";
  apod.reply(json([{
    ...imageArticle,
    media_type: "video",
    basic_html: `<video controls><source src="${source}" type="video/mp4"></video>`,
  }]));
  await page.route(imageArticle.hdurl, (route) => route.abort());
  await page.goto(apod.url);
  const panel = page.locator(panelSelector);

  await expect(panel).toHaveAttribute("data-state", "ready");
  await expect(panel.locator("video")).toHaveAttribute("src", source);
  await expect(panel.locator("video")).toHaveAttribute("controls", "");
  await expect(panel.getByRole("link", { name: "Open on NASA" })).toHaveAttribute("href", imageArticle.permalink);
});

test("renders a documented iframe entry and accepts absent explanation and artwork", async ({ page, apod }) => {
  const source = "https://www.youtube.com/embed/DzrCEm1ZBRY?rel=0";
  apod.reply(json([{
    ...imageArticle,
    media_type: "iframe",
    explanation: "",
    hdurl: undefined,
    basic_html: '<iframe src="//www.youtube.com/embed/DzrCEm1ZBRY?rel=0"></iframe>',
  }]));
  await page.route(source, (route) => route.fulfill({ body: "Video player", contentType: "text/html" }));
  await page.goto(apod.url);
  const panel = page.locator(panelSelector);

  await expect(panel).toHaveAttribute("data-state", "ready");
  await expect(panel.locator("iframe")).toHaveAttribute("src", source);
  await expect(panel.getByRole("region", { name: "APOD explanation" })).toHaveCount(0);
});

test("keeps a usable article ready when NASA supplies no image", async ({ page, apod }) => {
  apod.reply(json([{ ...imageArticle, hdurl: undefined, explanation: "" }]));
  await page.goto(apod.url);
  const panel = page.locator(panelSelector);

  await expect(panel).toHaveAttribute("data-state", "ready");
  await expect(panel.getByText("No image supplied")).toBeVisible();
});

test("shows empty for a successful list without an article", async ({ page, apod }) => {
  apod.reply(json([]));
  await page.goto(apod.url);
  const panel = page.locator(panelSelector);

  await expect(panel).toHaveAttribute("data-state", "empty");
  await expect(panel.getByText("No picture of the day")).toBeVisible();
  await expect(panel.getByRole("alert")).toHaveCount(0);
});

const errors = [
  { kind: "request", response: "disconnect", detail: "Could not reach NASA APOD." },
  { kind: "http", response: json({}, 503), detail: "NASA APOD returned HTTP 503." },
  { kind: "rate_limit", response: json({}, 429), detail: "NASA APOD rate limit reached (HTTP 429)." },
  { kind: "parse", response: { body: "{" }, detail: "NASA APOD returned unreadable JSON." },
  { kind: "schema", response: json([{ title: "Incomplete" }]), detail: "NASA APOD returned an unexpected article format." },
] as const;

for (const { kind, response, detail } of errors) {
  test(`shows the ${kind} failure with Retry`, async ({ page, apod }) => {
    apod.reply(response);
    await page.goto(apod.url);
    const panel = page.locator(panelSelector);

    await expect(panel).toHaveAttribute("data-state", "error");
    await expect(panel.locator("[data-error-kind]")).toHaveAttribute("data-error-kind", kind);
    await expect(panel.getByRole("alert")).toContainText(detail);
    await expect(panel.getByRole("button", { name: "Retry" })).toBeEnabled();
  });
}

test("Retry replaces a cached malformed response with the new result", async ({ page, apod }) => {
  apod.reply({ body: "{" });
  await page.goto(apod.url);
  const panel = page.locator(panelSelector);
  await expect(panel).toHaveAttribute("data-state", "error");

  await page.reload();
  await expect(panel).toHaveAttribute("data-state", "error");
  expect(apod.requests).toHaveLength(1);

  apod.reply(json([]));
  await panel.getByRole("button", { name: "Retry" }).click();
  await expect(panel).toHaveAttribute("data-state", "empty");
  expect(apod.requests).toHaveLength(2);
});
