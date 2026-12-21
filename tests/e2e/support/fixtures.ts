import { test as base, type Page } from "@playwright/test";
import { startMockUpstream } from "./mock-upstream";
import { withNextApp } from "./next-app";
import type { Reply } from "./sources";

type Upstream = Awaited<ReturnType<typeof startMockUpstream>>;

export const test = base.extend<{ app: { url: string; upstream: Upstream }; nasaKey: string }>({
  nasaKey: ["fixture-secret", { option: true }],
  page: async ({ page }, runTest) => {
    await page.route("**/*", (route) => {
      const { hostname } = new URL(route.request().url());
      return hostname === "127.0.0.1" ? route.continue() : route.abort();
    });
    await runTest(page);
  },
  app: async ({ nasaKey }, runTest) => {
    const upstream = await startMockUpstream();
    try {
      await withNextApp(upstream.origin, nasaKey, (url) => runTest({ url, upstream }));
    } finally {
      await upstream.close();
    }
  },
});

type MockRequest = ReturnType<Upstream["requests"]>[number];

export type Fixture<T, R = Reply> = {
  url: string;
  requests: T[];
  reply: (reply: R) => void;
};

export function sourceFixture<T>(
  { url, upstream }: { url: string; upstream: Upstream },
  prefix: string,
  format: (request: MockRequest) => T,
): Fixture<T> {
  return {
    url,
    get requests() { return upstream.requests(prefix).map(format); },
    reply: (reply) => upstream.reply(prefix, reply),
  };
}

export async function stubEarthImagery(page: Page) {
  await page.route("https://gibs.earthdata.nasa.gov/**", (route) => route.fulfill({
    path: "public/assets/earth-texture.webp", contentType: "image/webp",
  }));
}
