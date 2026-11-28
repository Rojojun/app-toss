import { defineConfig } from "@playwright/test";

// Isolated browser context and disposable H2 server; never uses a personal browser or production auth.
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 40_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  use: { baseURL: "http://127.0.0.1:5297", viewport: { width: 390, height: 844 }, trace: "retain-on-failure" },
  webServer: [
    {
      command: "../gradlew --no-daemon -p .. previewServer -PpreviewPort=18181",
      url: "http://127.0.0.1:18181/api/v1/health",
      timeout: 180_000,
      reuseExistingServer: false,
    },
    {
      command: "npm run dev -- --host 127.0.0.1 --port 5297 --strictPort",
      env: { VITE_API_BASE: "/api/v1", VITE_DEV_CODE: "salim-preview-owner", PREVIEW_API_TARGET: "http://127.0.0.1:18181" },
      url: "http://127.0.0.1:5297",
      timeout: 30_000,
      reuseExistingServer: false,
    },
  ],
});
