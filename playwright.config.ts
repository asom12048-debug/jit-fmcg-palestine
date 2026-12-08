import { defineConfig, devices } from "@playwright/test";

const databaseE2E = process.env.RUN_DB_E2E === "true";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  retries: process.env.CI ? 2 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: { baseURL: "http://<scrubbed-url-domain>", trace: "on-first-retry", screenshot: "only-on-failure" },
  projects: [
    { name: "chromium-desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile-chrome", use: { ...devices["Pixel 5"] } },
  ],
  webServer: databaseE2E ? undefined : {
    command: "PLAYWRIGHT_E2E=1 npm run dev -- --hostname 127.0.0.1 --port 3100",
    url: "http://<scrubbed-url-domain>/catalog-e2e",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
