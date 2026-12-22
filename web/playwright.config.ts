import { execSync } from "node:child_process";
import { defineConfig, devices } from "@playwright/test";

// Tests run against the packaged site in dist/ (served as it will be deployed). Reuses the Chromium already on this machine.
const chrome =
  process.env.CHROME ||
  execSync(
    "ls -d ~/.cache/ms-playwright/chromium-*/chrome-linux*/chrome 2>/dev/null | tail -1",
    { shell: "/bin/bash" },
  )
    .toString()
    .trim();
const PORT = Number(process.env.E2E_PORT ?? 4318);

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  reporter: [["list"]],
  use: {
    baseURL: `http://127.0.0.1:${PORT}${process.env.BASE_PATH ?? ""}/`,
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
    { name: "phone", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: `python3 -m http.server ${PORT} --bind 127.0.0.1 --directory dist`,
    port: PORT,
    reuseExistingServer: true,
  },
});
