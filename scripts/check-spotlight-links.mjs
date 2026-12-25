#!/usr/bin/env node
/**
 * Standalone validation script for Observatory Spotlight URLs.
 * Sends HEAD requests (falling back to GET when HEAD is rejected) to every
 * image src and articleUrl in app/panels/deep-space-spotlight/manifest.ts.
 * Never run on page load; run manually before releases or in scheduled CI.
 */
import { readFileSync } from "node:fs";
import path from "node:path";

const manifestPath = path.join(process.cwd(), "app/panels/deep-space-spotlight/manifest.ts");
const source = readFileSync(manifestPath, "utf8");

const wpUploads = source.match(/const WP_UPLOADS = "([^"]+)"/)?.[1] ?? "";
const romanArticles = source.match(/const ROMAN_ARTICLES = "([^"]+)"/)?.[1] ?? "";

const urls = new Set();
for (const match of source.matchAll(/`?\$\{WP_UPLOADS\}\/([^`"]+)`?/g)) {
  urls.add(`${wpUploads}/${match[1]}`);
}
for (const match of source.matchAll(/`?\$\{ROMAN_ARTICLES\}\/([^`"]+)`?/g)) {
  urls.add(`${romanArticles}/${match[1]}`);
}
for (const match of source.matchAll(/"(https:\/\/[^"]+)"/g)) {
  const url = match[1];
  if (url !== wpUploads && url !== romanArticles) {
    urls.add(url);
  }
}

let failures = 0;
for (const url of urls) {
  try {
    let response = await fetch(url, {
      method: "HEAD",
      redirect: "follow",
      headers: { "User-Agent": "SpaceJunkDashboard-LinkCheck/1.0" },
      signal: AbortSignal.timeout(15_000),
    });
    if (response.status === 405 || response.status === 403) {
      response = await fetch(url, {
        method: "GET",
        redirect: "follow",
        headers: { "User-Agent": "SpaceJunkDashboard-LinkCheck/1.0", Range: "bytes=0-0" },
        signal: AbortSignal.timeout(15_000),
      });
      await response.body?.cancel();
    }
    if (response.status >= 200 && response.status < 300) {
      console.log(`OK   ${response.status} ${url}`);
    } else {
      console.error(`FAIL ${response.status} ${url}`);
      failures++;
    }
  } catch (error) {
    console.error(`ERR  ${url}: ${error instanceof Error ? error.message : String(error)}`);
    failures++;
  }
}

if (failures > 0) {
  console.error(`\nSpotlight link check failed (${failures} non-200 URL${failures === 1 ? "" : "s"}).`);
  process.exit(1);
}
console.log(`\nAll ${urls.size} Spotlight URLs resolved with HTTP 2xx.`);
