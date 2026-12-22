import { execSync } from "node:child_process";
import { defineConfig, devices } from "@playwright/test";

// Claim flow against the real Pages Functions (wrangler pages dev), a fresh local D1 and a mock GitHub/LeetCode.
// Build first with NEXT_PUBLIC_CLAIMS=1. Run: bunx playwright test -c playwright.claims.config.ts
const chrome =
  process.env.CHROME ||
  (process.env.CI
    ? ""
    : execSync(
        "ls -d ~/.cache/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-linux*/chrome-headless-shell 2>/dev/null | tail -1",
        { shell: "/bin/bash" },
      )
        .toString()
        .trim());

export default defineConfig({
  testDir: "e2e-claims",
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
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
