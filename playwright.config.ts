import { defineConfig } from "@playwright/test";

export default defineConfig({
  projects: [
    { name: "e2e", testDir: "./tests/e2e" },
    { name: "unit", testDir: "./tests/unit" },
  ],
  workers: 1,
  use: {
    trace: "retain-on-failure",
    launchOptions: {
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
    },
  },
});
