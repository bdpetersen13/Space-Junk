import { test as base } from "@playwright/test";
import { spawn, type ChildProcess } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

type FixtureResponse = { body: string; status?: number } | "disconnect";
type FixtureReply = FixtureResponse | ((url: string) => FixtureResponse);
type ApodFixture = {
  url: string;
  reply: (response: FixtureReply) => void;
  requests: string[];
};

export const imageArticle = {
  date: "2026-12-05",
  title: "The Pinwheel Galaxy (M101)",
  media_type: "image",
  permalink: "https://science.nasa.gov/image-article/pinwheel/",
  hdurl: "https://assets.science.nasa.gov/pinwheel.jpg",
  alt: "A spiral galaxy in a field of stars.",
  explanation: "<strong>Explanation:</strong> M101 is a <a href=\"https://science.nasa.gov\">spiral galaxy</a> in Ursa Major.",
};

export function json(body: unknown, status = 200): FixtureResponse {
  return { body: JSON.stringify(body), status };
}

function appUrl(child: ChildProcess) {
  return new Promise<string>((resolve, reject) => {
    let output = "";
    const timer = setTimeout(() => reject(new Error(`Next did not start.\n${output}`)), 15_000);
    child.on("error", reject);
    child.on("exit", () => {
      clearTimeout(timer);
      reject(new Error(`Next exited.\n${output}`));
    });
    child.stderr?.on("data", (chunk) => { output += String(chunk); });
    child.stdout?.on("data", (chunk) => {
      output += String(chunk);
      const url = output.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
      if (url && output.includes("Ready in")) {
        clearTimeout(timer);
        resolve(url);
      }
    });
  });
}

export const test = base.extend<{ apod: ApodFixture }>({
  apod: async ({}, runTest) => {
    let response: FixtureReply = json([imageArticle]);
    const requests: string[] = [];
    const upstream = createServer((request, reply) => {
      if (request.url?.startsWith("/iss/")) {
        reply.writeHead(200, { "Content-Type": "application/json" }).end("{}");
        return;
      }
      if (request.url?.startsWith("/neo/")) {
        reply.writeHead(200, { "Content-Type": "application/json" })
          .end('{"element_count":0,"near_earth_objects":{}}');
        return;
      }
      if (request.url?.startsWith("/gst/")) {
        reply.writeHead(200, { "Content-Type": "application/json" }).end("[]");
        return;
      }
      if (request.url?.startsWith("/eonet/")) {
        reply.writeHead(200, { "Content-Type": "application/json" }).end('{"type":"FeatureCollection","features":[]}');
        return;
      }
      requests.push(request.url ?? "");
      const result = typeof response === "function" ? response(request.url ?? "") : response;
      if (result === "disconnect") {
        request.socket.destroy();
        return;
      }
      reply.writeHead(result.status ?? 200, { "Content-Type": "application/json" });
      reply.end(result.body);
    });
    upstream.listen(0, "127.0.0.1");
    await once(upstream, "listening");
    const { port } = upstream.address() as AddressInfo;

    const child = spawn(
      process.execPath,
      [require.resolve("next/dist/bin/next"), "start", "--hostname", "127.0.0.1", "--port", "0"],
      {
        env: {
          ...process.env,
          APOD_API_URL: `http://127.0.0.1:${port}/apod-basic/${randomUUID()}`,
          ISS_API_URL: `http://127.0.0.1:${port}/iss/${randomUUID()}`,
          NEOWS_API_URL: `http://127.0.0.1:${port}/neo/${randomUUID()}`,
          DONKI_GST_API_URL: `http://127.0.0.1:${port}/gst/${randomUUID()}`,
          EONET_API_URL: `http://127.0.0.1:${port}/eonet/${randomUUID()}`,
          NASA_API_KEY: "fixture-secret",
        },
      },
    );

    try {
      await runTest({ url: await appUrl(child), requests, reply: (next) => { response = next; } });
    } finally {
      if (child.exitCode === null && child.signalCode === null && child.pid) {
        const exited = once(child, "exit");
        child.kill();
        await exited;
      }
      upstream.closeAllConnections();
      upstream.close();
    }
  },
});
