import { expect } from "@playwright/test";
import { gpFixture } from "../fixtures/celestrak/gp";
import { test } from "./support/fixtures";
import { celestrakReply } from "./support/sources";

function elements(origin: string, set: string) {
  return `${origin}/api/orbit/elements/${set}`;
}

test("serves cached compact elements for the stations and active sets after first request", async ({ app, request }) => {
  expect(app.upstream.requests("/celestrak/")).toHaveLength(0);
  app.upstream.reply("/celestrak/", { body: gpFixture() });

  for (const set of ["stations", "active"]) {
    const initial = await request.get(elements(app.url, set));
    expect(initial.status()).toBe(200);
    const value = await initial.json();
    expect(value).toMatchObject({ status: "ready", count: 6, set, source: "CelesTrak GP" });
    expect(value.rows[2].slice(0, 2)).toEqual([101512, "SHENZHOU-24"]);
    const cached = await request.get(elements(app.url, set));
    expect(await cached.json()).toEqual(value);
    expect(app.upstream.requests("/celestrak/").filter(({ url }) => url.searchParams.get("GROUP") === set)).toHaveLength(1);
  }

  for (const { headers, url } of app.upstream.requests("/celestrak/")) {
    expect(headers["accept-encoding"]).toContain("gzip");
    expect(url.searchParams.get("FORMAT")).toBe("csv");
  }
});

test("returns local 404s, cached backoff and permanent stops without following upstream redirects", async ({ app, request }) => {
  const path = "/celestrak/";
  expect((await request.get(elements(app.url, "unlisted"))).status()).toBe(404);
  expect((await request.get(`${app.url}/api/orbit/satcat/invalid`)).status()).toBe(404);
  expect(app.upstream.requests(path)).toHaveLength(0);
  app.upstream.reply(path, (url) => {
    if (url.searchParams.get("GROUP") === "active") return { status: 403, body: "Paused" };
    if (url.searchParams.get("GROUP") === "stations") {
      return { status: 301, headers: { Location: `${app.upstream.origin}/celestrak/fixture/redirected` }, body: "" };
    }
    return celestrakReply(url);
  });

  for (const [set, status, permanent] of [["active", 403, false], ["stations", 301, true]] as const) {
    const failed = await request.get(elements(app.url, set));
    expect(failed.status()).toBe(200);
    const error = await failed.json();
    expect(error).toMatchObject({ status: "error", kind: "http", httpStatus: status, permanent });
    expect(Date.parse(error.nextAttemptAt) - Date.now()).toBeGreaterThan(7_100_000);
    expect(await (await request.get(elements(app.url, set))).json()).toEqual(error);
  }
  expect(app.upstream.requests(path)).toHaveLength(2);
});

test("keeps valid empty data and selected SATCAT records distinct from parse errors", async ({ app, request }) => {
  const empty = await request.get(elements(app.url, "stations"));
  expect(await empty.json()).toMatchObject({ status: "empty", count: 0 });
  const catalog = await request.get(`${app.url}/api/orbit/satcat/101512`);
  expect(await catalog.json()).toMatchObject({ status: "ready", data: { id: 101512, objectType: "PAY" } });
  expect(await (await request.get(`${app.url}/api/orbit/satcat/111111`)).json()).toMatchObject({ status: "empty" });
  app.upstream.reply("/celestrak/", { body: '"unterminated' });
  expect(await (await request.get(elements(app.url, "visual"))).json()).toMatchObject({ status: "error", kind: "parse" });
});

test("pauses new CelesTrak requests across sets after an upstream service outage", async ({ app, request }) => {
  app.upstream.reply("/celestrak/", { status: 503, body: "Unavailable" });
  const stations = await request.get(elements(app.url, "stations"));
  expect(await stations.json()).toMatchObject({ status: "error", kind: "http", httpStatus: 503 });
  const visual = await request.get(elements(app.url, "visual"));
  expect(await visual.json()).toMatchObject({ status: "error", kind: "http", httpStatus: 503, detail: /is paused/ });
  expect(app.upstream.requests("/celestrak/")).toHaveLength(1);
});

test("keeps an active-set 404 stopped across repeat route requests", async ({ app, request }) => {
  app.upstream.reply("/celestrak/", { status: 404, body: "Retired query" });
  const endpoint = elements(app.url, "active");
  const first = await (await request.get(endpoint)).json();
  expect(first).toMatchObject({ status: "error", kind: "http", httpStatus: 404, permanent: true });
  expect(await (await request.get(endpoint)).json()).toEqual(first);
  expect(app.upstream.requests("/celestrak/")).toHaveLength(1);
});
