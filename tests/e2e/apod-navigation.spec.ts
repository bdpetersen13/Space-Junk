import { expect } from "@playwright/test";
import { imageArticle, json, test } from "../fixtures/apod";

const panelSelector = '[data-panel="apod"]:visible';

test("browses days across a leap day, preserves history and reuses cached dates", async ({ page, apod }) => {
  const dates: Record<string, string> = {
    "240301": "2024-03-01",
    "240229": "2024-02-29",
    "240228": "2024-02-28",
  };
  apod.reply((url) => {
    const query = new URL(url, "http://fixture").searchParams;
    const date = dates[query.get("date_from") ?? ""];
    expect(query.get("date_to")).toBe(query.get("date_from"));
    return json([{ ...imageArticle, date, title: `APOD ${date}` }]);
  });
  await page.goto(`${apod.url}?apod=2024-03-01&other=keep`);
  const panel = page.locator(panelSelector);
  const datesNav = panel.getByRole("navigation", { name: "APOD dates" });

  await expect(panel.getByRole("heading", { name: "APOD 2024-03-01" })).toBeVisible();
  await datesNav.getByRole("button", { name: "Previous day" }).click();
  await expect(panel.getByRole("heading", { name: "APOD 2024-02-29" })).toBeVisible();
  await datesNav.getByRole("button", { name: "Previous day" }).click();
  await expect(panel.getByRole("heading", { name: "APOD 2024-02-28" })).toBeVisible();
  await datesNav.getByRole("button", { name: "Next day" }).click();
  await expect(panel.getByRole("heading", { name: "APOD 2024-02-29" })).toBeVisible();
  expect(new URL(page.url()).searchParams.get("other")).toBe("keep");
  expect(apod.requests).toHaveLength(3);

  await page.goBack();
  await expect(datesNav.locator("time")).toHaveText("2024-02-28");
  await page.reload();
  await expect(panel.getByRole("heading", { name: "APOD 2024-02-28" })).toBeVisible();
  expect(apod.requests).toHaveLength(3);
});

test("clamps dates before the archive and quietly disables the first-day boundary", async ({ page, apod }) => {
  apod.reply(json([{ ...imageArticle, date: "1995-06-16" }]));
  await page.goto(`${apod.url}?apod=1990-01-01`);
  const panel = page.locator(panelSelector);
  const navigation = panel.getByRole("navigation", { name: "APOD dates" });

  await expect(panel).toHaveAttribute("data-state", "ready");
  await expect(navigation).toHaveAttribute("data-boundary", "start");
  await expect(navigation.getByText("Start of archive")).toBeVisible();
  await expect(navigation.getByRole("button", { name: "Previous day" })).toBeDisabled();
  await expect(navigation.getByRole("button", { name: "Next day" })).toBeEnabled();
  await expect(panel.getByRole("alert")).toHaveCount(0);
  expect(apod.requests).toHaveLength(1);
  expect(apod.requests[0]).toContain("date_from=950616&date_to=950616");

  await navigation.getByRole("button", { name: "Previous day" }).evaluate((button: HTMLButtonElement) => button.click());
  expect(apod.requests).toHaveLength(1);
  await page.setViewportSize({ width: 375, height: 812 });
  await expect(navigation).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
});

test("clamps future dates to today and disables forward navigation", async ({ page, apod }) => {
  const today = new Date().toISOString().slice(0, 10);
  apod.reply(json([{ ...imageArticle, date: today }]));
  await page.goto(`${apod.url}?apod=2100-01-01`);
  const panel = page.locator(panelSelector);
  const navigation = panel.getByRole("navigation", { name: "APOD dates" });

  await expect(panel).toHaveAttribute("data-state", "ready");
  await expect(navigation.locator("time")).toHaveText(today);
  await expect(navigation).toHaveAttribute("data-boundary", "today");
  await expect(navigation.getByText("Today · UTC")).toBeVisible();
  await expect(navigation.getByRole("button", { name: "Next day" })).toBeDisabled();
  await expect(navigation.getByRole("button", { name: "Previous day" })).toBeEnabled();
  await expect(panel.getByRole("alert")).toHaveCount(0);
  expect(apod.requests).toHaveLength(1);
  expect(apod.requests[0]).toContain(`date_from=${today.slice(2).replaceAll("-", "")}`);
  await navigation.getByRole("button", { name: "Next day" }).evaluate((button: HTMLButtonElement) => button.click());
  expect(apod.requests).toHaveLength(1);
});

test("keeps an archive gap empty and preserves the specific failure on an adjacent date", async ({ page, apod }) => {
  apod.reply((url) => new URL(url, "http://fixture").searchParams.get("date_from") === "950617"
    ? json([])
    : { body: "{" });
  await page.goto(`${apod.url}?apod=1995-06-17`);
  const panel = page.locator(panelSelector);
  const navigation = panel.getByRole("navigation", { name: "APOD dates" });

  await expect(panel).toHaveAttribute("data-state", "empty");
  await expect(panel.getByText("NASA APOD has no article for 1995-06-17.")).toBeVisible();
  await expect(navigation.getByRole("button", { name: "Previous day" })).toBeEnabled();
  await expect(navigation.getByRole("button", { name: "Next day" })).toBeEnabled();
  await expect(navigation).not.toHaveAttribute("data-boundary");
  await navigation.getByRole("button", { name: "Next day" }).click();
  await expect(navigation.locator("time")).toHaveText("1995-06-18");
  await expect(panel).toHaveAttribute("data-state", "error");
  await expect(panel.getByRole("alert")).toContainText("NASA APOD returned unreadable JSON.");

  apod.reply(json([{ ...imageArticle, date: "1995-06-18" }]));
  await panel.getByRole("button", { name: "Retry" }).click();
  await expect(panel).toHaveAttribute("data-state", "ready");
  await expect(navigation.locator("time")).toHaveText("1995-06-18");
});

test("rejects an article for the wrong selected date", async ({ page, apod }) => {
  await page.goto(`${apod.url}?apod=2024-02-29`);
  const panel = page.locator(panelSelector);
  await expect(panel).toHaveAttribute("data-state", "error");
  await expect(panel.locator("[data-error-kind]")).toHaveAttribute("data-error-kind", "schema");
  await expect(panel.getByRole("navigation").locator("time")).toHaveText("2024-02-29");
});
