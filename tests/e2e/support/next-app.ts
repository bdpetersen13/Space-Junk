import { spawn, type ChildProcess } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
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

export async function withNextApp(origin: string, nasaKey: string, runTest: (url: string) => Promise<void>) {
  const overrides = Object.fromEntries(sources.map(({ env, prefix, suffix = "" }) => (
    [env, `${origin}${prefix}${randomUUID()}${suffix}`]
  )));
  const child = spawn(process.execPath, [
    require.resolve("next/dist/bin/next"), "start", "--hostname", "127.0.0.1", "--port", "0",
  ], {
    env: { ...process.env, ...overrides, NASA_API_KEY: nasaKey, UPSTREAM_ALLOWLIST: origin },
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
