import { spawn, type ChildProcess } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { rmSync } from "node:fs";
import { sources } from "./sources";

function readyUrl(child: ChildProcess) {
  return new Promise<string>((resolve, reject) => {
    let output = "";
    const timer = setTimeout(() => reject(new Error(`Next did not start.\n${output}`)), 15_000);
    child.once("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.once("exit", () => {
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

export async function withNextApp(
  origin: string,
  runTest: (url: string) => Promise<void>,
  {
    retrievalClockOffsetMs,
    emptyEnv = false,
  }: { retrievalClockOffsetMs?: number; emptyEnv?: boolean } = {},
) {
  // Clear any build-time ISR seed for static Route Handlers so each isolated
  // mock-upstream instance populates its own in-memory ISR entry.
  rmSync(".next/server/app/api/sun/ovation.body", { force: true });
  rmSync(".next/server/app/api/sun/ovation.meta", { force: true });

  const overrides = Object.fromEntries(sources.map(({ env, prefix, suffix = "" }) => (
    [env, `${origin}${prefix}${randomUUID()}${suffix}`]
  )));
  // Date.now supplies cache timestamps. Keep new Date() at real time so a test
  // can exercise an old timestamp without waiting through the source cache.
  const clockArgs = retrievalClockOffsetMs === undefined ? [] : [
    "--import", `data:text/javascript,${encodeURIComponent(
      `const clock = Date.now; Date.now = () => clock() + ${Number(retrievalClockOffsetMs)};`,
    )}`,
  ];
  const baseEnv: NodeJS.ProcessEnv = emptyEnv
    ? { PATH: process.env.PATH ?? "", NODE_ENV: "production" }
    : process.env;
  const child = spawn(process.execPath, [
    ...clockArgs,
    require.resolve("next/dist/bin/next"), "start", "--hostname", "127.0.0.1", "--port", "0",
  ], {
    env: { ...baseEnv, ...overrides, UPSTREAM_ALLOWLIST: origin },
  });
  try {
    await runTest(await readyUrl(child));
  } finally {
    if (child.pid && child.exitCode === null && child.signalCode === null) {
      const exited = once(child, "exit");
      child.kill();
      await exited;
    }
  }
}
