#!/usr/bin/env node
// Pictures of a page, for looking at a change: bun run shot <url or html file> [--width 390,1280] [--full] [--dark]
// [--select ".px-foot"] [--wait 500] [--out <folder>]. Uses whichever Chromium is already on this machine, prints each
// picture's full path once it is written, and says when a page is wider than the screen. Exits with 1 if one failed.
import { existsSync, globSync, mkdirSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { chromium } from "@playwright/test";

const { values: o, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    width: { type: "string", default: "390,1280" },
    full: { type: "boolean", default: false },
    dark: { type: "boolean", default: false },
    select: { type: "string" },
    wait: { type: "string", default: "400" },
    out: { type: "string" },
  },
});
const target = positionals[0];
if (!target) {
  console.error(
    'usage: bun run shot <url or html file> [--width 390,1280] [--full] [--dark] [--select ".px-foot"]',
  );
  process.exit(1);
}
// `bun run` moves to web/, so a relative file may have been meant from where the command was typed
const from = [
  process.env.INIT_CWD,
  process.cwd(),
  join(process.cwd(), ".."),
].filter(Boolean);
const file = /^https?:/.test(target)
  ? undefined
  : from.map((d) => resolve(d, target)).find(existsSync);
if (!file && !/^https?:/.test(target)) {
  console.error(`no such file: ${target} (looked in ${from.join(", ")})`);
  process.exit(1);
}
const url = file ? pathToFileURL(file).href : target;

/** Every browser that could do, best first: a headless shell opens fastest and never shows a window. */
function browsers() {
  const mac = process.platform === "darwin";
  const kept =
    process.env.PLAYWRIGHT_BROWSERS_PATH ??
    join(homedir(), mac ? "Library/Caches" : ".cache", "ms-playwright");
  const newest = (pattern) =>
    globSync(join(kept, pattern)).sort(
      (a, b) =>
        Number(b.match(/-(\d+)\//)?.[1]) - Number(a.match(/-(\d+)\//)?.[1]),
    );
  return [
    process.env.CHROME,
    ...newest(
      "chromium_headless_shell-*/chrome-*/{chrome-headless-shell,headless_shell}",
    ),
    ...newest("chromium-*/chrome-*/{chrome,*.app/Contents/MacOS/*}"),
    ...["Google Chrome", "Brave Browser", "Chromium"].map(
      (a) => `/Applications/${a}.app/Contents/MacOS/${a}`,
    ),
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
  ].filter((p) => p && existsSync(p));
}
async function open() {
  const tried = [];
  for (const executablePath of browsers()) {
    try {
      return await chromium.launch({
        executablePath,
        args: ["--no-sandbox", "--disable-dev-shm-usage"],
      });
    } catch (e) {
      tried.push(`${executablePath}: ${String(e).split("\n")[0]}`);
    }
  }
  console.error(
    tried.length
      ? `no browser started:\n${tried.join("\n")}`
      : "no Chromium on this machine; run: bunx playwright install chromium-headless-shell",
  );
  process.exit(1);
}

const out = o.out
  ? resolve(from[0], o.out)
  : join(tmpdir(), `tiu-shots-${process.pid}`);
mkdirSync(out, { recursive: true });
const browser = await open();
let failed = false;
for (const width of o.width.split(",").map(Number)) {
  const page = await browser.newPage({
    viewport: { width, height: width < 700 ? 844 : 900 },
    deviceScaleFactor: width < 700 ? 2 : 1,
    colorScheme: o.dark ? "dark" : "light",
  });
  try {
    await page.goto(url, { waitUntil: "load", timeout: 45_000 });
    await page.waitForTimeout(Number(o.wait));
    const path = join(out, `${width}${o.dark ? "-dark" : ""}.png`);
    if (o.select) await page.locator(o.select).first().screenshot({ path });
    else await page.screenshot({ path, fullPage: o.full });
    const wide = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    const past = await page.evaluate(
      (w) =>
        [...document.querySelectorAll("body *")]
          .filter((e) => e.getBoundingClientRect().right > w + 1)
          .slice(0, 5)
          .map(
            (e) =>
              `${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : ""}${typeof e.className === "string" && e.className ? `.${e.className.trim().split(/\s+/)[0]}` : ""}`,
          ),
      width,
    );
    console.log(`wrote ${path}`);
    console.log(
      wide > width
        ? `  the page is ${wide}px wide on a ${width}px screen: ${wide - width}px are past the side (${past.join(", ")})`
        : `  fits a ${width}px screen`,
    );
  } catch (e) {
    failed = true;
    console.error(`${width}px failed: ${String(e).split("\n")[0]}`);
  }
  await page.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
