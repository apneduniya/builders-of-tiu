import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const inside = (folder: string, begins: string) =>
  (existsSync(folder) ? readdirSync(folder) : [])
    .filter((name) => name.startsWith(begins))
    .map((name) => join(folder, name));
const build = (path: string) => Number(path.split("-").at(-1));

/** The browser for the tests: CHROME, or the newest headless shell Playwright ever put on this machine, so a run doesn't
 *  stop for a download. Nothing in CI, where Playwright brings its own. */
export function browser(): string | undefined {
  if (process.env.CHROME) return process.env.CHROME;
  if (process.env.CI) return undefined;
  const mac = process.platform === "darwin";
  const kept =
    process.env.PLAYWRIGHT_BROWSERS_PATH ??
    join(homedir(), mac ? "Library/Caches" : ".cache", "ms-playwright");
  return inside(kept, "chromium_headless_shell-")
    .sort((a, b) => build(b) - build(a))
    .flatMap((shell) =>
      inside(shell, `chrome-headless-shell-${mac ? "mac" : "linux"}`),
    )
    .map((folder) => join(folder, "chrome-headless-shell"))
    .find((path) => existsSync(path));
}
