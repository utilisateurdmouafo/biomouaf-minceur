import { defineConfig, devices } from "@playwright/test";

const chromePath = process.env.CHROME_PATH; // ex. /usr/bin/google-chrome quand les navigateurs Playwright ne sont pas installés

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    launchOptions: chromePath ? { executablePath: chromePath } : {},
  },
  projects: [
    { name: "mobile-360", use: { ...devices["Pixel 5"], viewport: { width: 360, height: 740 }, browserName: "chromium" } },
    // Sur ordinateur, seule la visite de toutes les pages (FR et EN) est rejouée
    { name: "desktop-1280", testMatch: /(tour|calendrier|exemples|gestion|guide|resultats)\.spec\.ts/, use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 }, browserName: "chromium" } },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : { command: "npm run start", url: "http://localhost:3000", reuseExistingServer: true, timeout: 120_000 },
});
