import { defineConfig, devices } from "@playwright/test";
import { browser } from "./test/browser";

// Claim flow against the real Worker (wrangler dev), a fresh local database and bucket, and a mock GitHub/LeetCode.
// Build first with `bun run worker:fixture`. Run: bun run e2e:claims
const chrome = browser();

export default defineConfig({
  testDir: "e2e-claims",
  // one at a time, as they share a database; `fullyParallel` only lets CI's shards take a file's groups apart
  fullyParallel: true,
  workers: 1,
  // the report is what a failed job uploads
  reporter: process.env.CI
    ? [["list"], ["html", { open: "never" }]]
    : [["list"]],
  use: {
    baseURL: "http://127.0.0.1:4410/",
    // the form posts to GitHub; the mock lives on another port, which the real CSP (github.com only) would block
    bypassCSP: true,
    launchOptions: chrome
      ? { executablePath: chrome, args: ["--no-sandbox"] }
      : undefined,
  },
  projects: [
    {
      name: "desktop",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 900 },
      },
    },
    { name: "phone", use: { ...devices["Pixel 7"] }, grep: /@phone/ },
  ],
  webServer: [
    {
      command: "bun test/worker/mock-upstream.ts",
      port: 4411,
      reuseExistingServer: false,
    },
    {
      command: "bash test/worker/serve.sh",
      port: 4410,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
