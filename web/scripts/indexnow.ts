// Tells Bing and the other search engines that take part in IndexNow which pages are new, changed or gone. Google doesn't.
//   bun scripts/indexnow.ts --bucket <name> --site <https://...> [--data ../data/public] [--dry]
// The watcher runs it once an hour. It remembers what it told them in data/cache, so nothing is reported twice, and what
// they didn't take is reported by the next run. --dry only says what it would report.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { codeOf, news, type Told } from "./indexnow-news";
import { type Kept, keptFile } from "./kept";

/** Not a secret: it is public/<key>.txt on the site, which is how they know the report is ours (indexnow.org). */
export const KEY = "75407b765860bcabbe4eadd71e70679b";

async function main() {
  const { values: arg } = parseArgs({
    options: {
      bucket: { type: "string" },
      site: { type: "string" },
      data: {
        type: "string",
        default: join(import.meta.dir, "../../data/public"),
      },
      dry: { type: "boolean", default: false },
    },
  });
  if (!arg.bucket || !arg.site) throw new Error("needs --bucket and --site");
  const { origin, host } = new URL(arg.site);
  const ask = async (path: string) => {
    const r = await fetch(origin + path, {
      signal: AbortSignal.timeout(30_000),
    });
    if (!r.ok) throw new Error(`${path}: ${r.status}`);
    return r.text();
  };
  const read = <T>(file: string): T | null =>
    existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as T) : null;

  const kept = read<Kept>(keptFile(arg.data!, arg.bucket));
  if (!kept) return; // nothing has been released from here yet
  const paths = [
    ...(await ask("/sitemap.xml")).matchAll(/<loc>([^<]+)<\/loc>/g),
  ]
    .map((m) => new URL(m[1]!))
    .filter((u) => u.origin === origin)
    .map((u) => u.pathname);
  // a preview's sitemap names the real site, and a broken one names nothing: neither means that every page is gone
  if (!paths.length) throw new Error("no pages of this site in its sitemap");

  const file = join(arg.data!, "..", "cache", `indexnow-${arg.bucket}.json`);
  const { fresh, changed, gone, told } = news(
    read<Told>(file) ?? {},
    new Map(paths.map((p) => [p, codeOf(p, kept)])),
    Date.now(),
  );
  const all = [...fresh, ...changed, ...gone];
  if (!all.length) return;
  const what = `${fresh.length} new, ${changed.length} changed, ${gone.length} gone`;
  if (arg.dry) {
    console.log(`search engines would be told: ${what}`);
    return;
  }
  // they refuse a report whose key they can't find, and may remember that
  if ((await ask(`/${KEY}.txt`)).trim() !== KEY)
    throw new Error("the key isn't on the site");
  const r = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    // up to 10,000 in one go
    body: JSON.stringify({
      host,
      key: KEY,
      urlList: all.slice(0, 10_000).map((p) => origin + p),
    }),
    signal: AbortSignal.timeout(30_000),
  });
  // 202: taken, and they look at the key later
  if (!r.ok) throw new Error(`IndexNow: ${r.status}`);
  writeFileSync(file, JSON.stringify(told));
  console.log(`search engines told: ${what}`);
}

if (import.meta.main) await main();
