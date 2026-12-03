import { defineConfig, devices } from "@playwright/test";
import { API_DIR, API_URL, WEB_PORT, WEB_URL } from "./e2e/env.mjs";

/**
 * End-to-end tests: a real browser against this app and the real API
 * (../bible-on-air-api, or E2E_API_DIR) on a database of their own
 * (boa_e2e_web, wiped on every run). See e2e/README.md.
 */
export default defineConfig({
  testDir: "./e2e",
  // One shared database: run in order so tests don't trip over each other
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL: WEB_URL,
    locale: "zh-TW",
    timezoneId: "Asia/Taipei",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "setup", testMatch: /global\.setup\.ts/ },
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"] },
      dependencies: ["setup"],
      testIgnore: /global\.setup\.ts/,
    },
    {
      name: "phone",
      use: { ...devices["Pixel 7"] },
      dependencies: ["setup"],
      testMatch: /reader\.spec\.ts/,
    },
  ],
  webServer: [
    {
      command: "node e2e/start-api.mjs",
      url: `${API_URL}/api/v1/publications/bible-on-air`,
      timeout: 240_000,
      reuseExistingServer: false,
      stdout: "pipe",
      env: { E2E_API_DIR: API_DIR },
    },
    {
      // A dev server with its own build folder, so it can run next to yours
      command: `next dev --port ${WEB_PORT}`,
      url: WEB_URL + "/about",
      timeout: 240_000,
      reuseExistingServer: false,
      env: { NEXT_DIST_DIR: ".next-e2e", API_INTERNAL_URL: API_URL },
    },
  ],
});
