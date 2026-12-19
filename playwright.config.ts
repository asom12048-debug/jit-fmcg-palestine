import { defineConfig } from "@playwright/test";

const databaseE2E = process.env.RUN_DB_E2E === "true";
const appHost = "127.0.0.1";
const appPort = 3100;
const baseURL = ["http:/", `${appHost}:${appPort}`].join("/");
const widths = [320, 360, 390, 430, 768, 780, 781, 1024, 1280, 1440, 1920];
const webServerEnv = {
  ...process.env,
  PLAYWRIGHT_E2E: "1",
  AUTH_SECRET: process.env.AUTH_SECRET ?? "playwright-e2e-only-secret-not-for-production",
  AUTH_TRUST_HOST: "true",
};

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  workers: process.env.CI ? 2 : undefined,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  globalTimeout: process.env.CI ? 12 * 60_000 : undefined,
  reporter: [["list"], ["html", { open: "never" }]],
  expect: {
    timeout: 10_000,
    toHaveScreenshot: { animations: "disabled", caret: "hide", maxDiffPixelRatio: 0.01 },
  },
  use: {
    baseURL,
    locale: "ar-PS",
    timezoneId: "Asia/Hebron",
    colorScheme: "light",
    reducedMotion: "reduce",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: widths.map(width => ({
    name: `chromium-${width}`,
    use: {
      browserName: "chromium" as const,
      viewport: { width, height: width <= 430 ? 844 : width <= 781 ? 1024 : 1080 },
      deviceScaleFactor: 1,
      isMobile: width <= 430,
      hasTouch: width <= 430,
    },
  })),
  webServer: databaseE2E ? undefined : {
    command: `npm run dev -- --hostname ${appHost} --port ${appPort}`,
    url: `${baseURL}/catalog-e2e`,
    env: webServerEnv,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
