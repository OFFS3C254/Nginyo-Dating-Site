import { defineConfig, devices } from "@playwright/test";

// Phone-sized by default (docs/06: Playwright at 360 px).
// Uses a running `pnpm dev` on port 3000, or starts one. Next.js allows only
// one dev server per project folder.
const PORT = 3000;

const PHONE = {
  ...devices["Desktop Chrome"],
  viewport: { width: 360, height: 800 },
  isMobile: true,
  hasTouch: true,
  // A fake front camera for the selfie check
  permissions: ["camera"],
  launchOptions: {
    args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
  },
};

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  globalTeardown: "./tests/e2e/global-teardown.ts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? "github" : "list",
  timeout: 60_000,
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "phone-chromium",
      testIgnore: /invite\.spec/,
      use: PHONE,
    },
    {
      // Closes sign-up for everyone while it runs, so it goes last
      name: "after-the-rest",
      testMatch: /invite\.spec/,
      dependencies: ["phone-chromium"],
      use: PHONE,
    },
  ],
  webServer: {
    command: "pnpm dev",
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    // Shows the Google button; nothing is ever sent to Google in tests
    env: { GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID || "test-client" },
  },
});
