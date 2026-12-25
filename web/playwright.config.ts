import { execSync } from "node:child_process";
import { defineConfig, devices } from "@playwright/test";

// Tests run against the built site on Next's own server, its pages finished as the Worker does it (test/site/serve.ts), drawn
// from the synthetic release in .fixture/. See TESTING.md for when to run what.
// Locally: one worker and the light headless shell already on this machine, so a run never starves the VPS.
// CI: Playwright's own browser and the runner's cores.
const CI = !!process.env.CI;
const chrome =
  process.env.CHROME ||
  (CI
    ? ""
    : execSync(
        "ls -d ~/.cache/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-linux*/chrome-headless-shell 2>/dev/null | tail -1",
        { shell: "/bin/bash" },
      )
        .toString()
        .trim());
const PORT = Number(process.env.E2E_PORT ?? 4318);

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: CI ? undefined : Number(process.env.E2E_WORKERS ?? 1),
  retries: CI ? 1 : 0,
  forbidOnly: CI,
  // the VPS draws the hero without a GPU: what takes 2 to 3 s there when it is quiet can pass 5 s when it is busy, and
  // a missed wait stops the daily deploy. CI keeps Playwright's 5 s.
  expect: { timeout: CI ? 5_000 : 15_000 },
  reporter: CI ? [["github"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL: `http://127.0.0.1:${PORT}${process.env.BASE_PATH ?? ""}/`,
    trace: CI ? "on-first-retry" : "off",
    launchOptions: chrome
      ? {
          executablePath: chrome,
          args: ["--no-sandbox", "--disable-dev-shm-usage"],
        }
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
    // phones run only the tests that behave differently there (tagged @phone)
    { name: "phone", use: { ...devices["Pixel 7"] }, grep: /@phone/ },
  ],
  webServer: {
    command: `bun test/site/serve.ts ${PORT}`,
    port: PORT,
    env: {
      SNAPSHOT_PATH:
        process.env.SNAPSHOT_PATH ?? `${__dirname}/.fixture/snapshot.json`,
      ACTIVITY_PATH:
        process.env.ACTIVITY_PATH ?? `${__dirname}/.fixture/activity.json`,
    },
    reuseExistingServer: !CI,
  },
});
