import { defineConfig } from "@playwright/test";

const deployedURL = process.env.BAKS_TEST_URL;

export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  workers: 1,
  use: {
    baseURL: deployedURL || "http://127.0.0.1:3187",
    channel: process.env.PLAYWRIGHT_CHANNEL,
    screenshot: "only-on-failure",
  },
  webServer: deployedURL ? undefined : {
    command: "npm run start -- --hostname 127.0.0.1 --port 3187",
    url: "http://127.0.0.1:3187/api/health",
    reuseExistingServer: true,
    env: { DATABASE_URL: "" },
    timeout: 60000,
  },
});
