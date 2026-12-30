import { defineConfig, devices } from "@playwright/test";
import { SITE } from "./e2e/settings.js";

/*
 * Browser checks: npm run e2e -w frontend
 * Builds the app, starts an API with its own database, then opens the screens
 * on phones, tablets, laptops and a large monitor in Chrome, Safari's engine
 * (WebKit) and Firefox. Needs MongoDB on this computer and, once:
 *   npx playwright install chromium webkit firefox
 */
process.env.E2E_API_URL = "http://localhost:5055/api/v1";
const SCREENS = /screens\.spec/;

export default defineConfig({
  testDir: "./e2e",
  outputDir: "./test-results",
  timeout: 60000,
  expect: { timeout: 10000 },
  workers: 3,
  retries: 1,
  reporter: [["list"]],
  use: { baseURL: SITE, locale: "en-IN", timezoneId: "Asia/Kolkata", actionTimeout: 15000, trace: "retain-on-failure", serviceWorkers: "block" },
  projects: [
    { name: "flows", testMatch: /flows\.spec/, use: { ...devices["Desktop Chrome"] } },
    { name: "flows-iphone", testMatch: /flows\.spec/, use: { ...devices["iPhone 15 Pro"] } },
    { name: "installed-app", testMatch: /pwa\.spec/, use: { ...devices["Pixel 7"], serviceWorkers: "allow", channel: process.env.E2E_CHANNEL || (process.env.CI ? "chromium" : undefined) } },
    ...[["install-android", devices["Pixel 7"]], ["install-iphone", devices["iPhone 15 Pro"]], ["install-ipad", devices["iPad (gen 7)"]], ["install-windows", { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 768 } }], ["install-mac", { ...devices["Desktop Safari"], viewport: { width: 1440, height: 900 } }]].map(([name, use]) => ({ name, testMatch: /install\.spec/, use })),
    { name: "small-android", testMatch: SCREENS, use: { ...devices["Galaxy S8"], viewport: { width: 360, height: 640 } } },
    { name: "iphone-se", testMatch: SCREENS, use: { ...devices["iPhone SE"] } },
    { name: "iphone-15-pro", testMatch: SCREENS, use: { ...devices["iPhone 15 Pro"] } },
    { name: "iphone-15-pro-landscape", testMatch: SCREENS, use: { ...devices["iPhone 15 Pro landscape"] } },
    { name: "pixel", testMatch: SCREENS, use: { ...devices["Pixel 7"] } },
    { name: "ipad", testMatch: SCREENS, use: { ...devices["iPad (gen 7)"] } },
    { name: "ipad-landscape", testMatch: SCREENS, use: { ...devices["iPad (gen 7) landscape"] } },
    { name: "android-tablet", testMatch: SCREENS, use: { ...devices["Galaxy Tab S4"] } },
    { name: "laptop-chrome", testMatch: SCREENS, use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 768 } } },
    { name: "laptop-firefox", testMatch: SCREENS, use: { ...devices["Desktop Firefox"], viewport: { width: 1366, height: 768 } } },
    { name: "laptop-safari", testMatch: SCREENS, use: { ...devices["Desktop Safari"], viewport: { width: 1440, height: 900 } } },
    { name: "large-monitor", testMatch: SCREENS, use: { ...devices["Desktop Chrome"], viewport: { width: 2560, height: 1440 } } },
  ],
  webServer: [
    { command: "node e2e/start-api.mjs", url: "http://localhost:5055/health/ready", timeout: 180000, reuseExistingServer: false },
    { command: "npx vite build --outDir .e2e-dist && npx vite preview --outDir .e2e-dist --port 4173 --strictPort", url: SITE, timeout: 180000, reuseExistingServer: false, env: { VITE_API_URL: "http://localhost:5055/api/v1" } },
  ],
});
