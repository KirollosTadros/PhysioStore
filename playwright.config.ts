import { defineConfig } from "@playwright/test";

// End-to-end tests against a running dev server (npm run dev) and local Supabase
// with the demo accounts (npm run demo:seed).
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: process.env.BASE_URL ?? "http://localhost:3000",
    trace: "off",
    launchOptions: {
      executablePath: process.env.CHROME_PATH ?? (process.platform === "linux" ? "/usr/bin/google-chrome" : undefined),
      args: ["--no-sandbox"],
    },
  },
});
