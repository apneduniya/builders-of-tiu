// Opens the profiles that have to be drawn again, so no visitor is the one who waits for it (ADR 0015):
//   bun scripts/ready.ts --bucket <name> --site <https://...> [--data ../data/public]
// After a release that is the handful it changed; after a deploy, everyone. It remembers which are done, so it can be run at
// any time and stopped at any time. Needs RELEASE_KEY, to have a page drawn once more when an old one came back.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { type Kept, keptFile } from "./kept";

/** At once: enough to be through everyone in a few minutes, few enough that visitors don't notice. */
const TOGETHER = 6;

const { values: arg } = parseArgs({
  options: {
    bucket: { type: "string" },
    site: { type: "string" },
    data: {
      type: "string",
      default: join(import.meta.dir, "../../data/public"),
    },
  },
});
const key = process.env.RELEASE_KEY;
if (!arg.bucket || !arg.site || !key)
  throw new Error("needs --bucket, --site and RELEASE_KEY");
const { bucket, site, data } = arg as Record<
  "bucket" | "site" | "data",
  string
>;

const read = <T>(file: string): T | null =>
  existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as T) : null;
const ask = (path: string, init?: RequestInit) =>
  fetch(new URL(path, site), { signal: AbortSignal.timeout(30_000), ...init });

const kept = read<Kept>(keptFile(data, bucket));
if (!kept) {
  console.log("ready: nothing has been released from here yet");
  process.exit();
}
const { code = "" } = (await (await ask("/version.json")).json()) as {
  code?: string;
};
// a deploy, or a change around every page, means everyone again
const of = [code, kept.frame, kept.all].join(" ");
const file = join(data, "..", "cache", `ready-${bucket}.json`);
type Done = { of: string; pages: Record<string, string> };
const before = read<Done>(file);
const done: Done = before?.of === of ? before : { of, pages: {} };

const started = Date.now();
const todo = Object.keys(kept.pages).filter(
  (id) => done.pages[id] !== kept.pages[id],
);

/** Opens these pages; returns whoever's still shows something else. */
async function open(ids: string[]): Promise<string[]> {
  const left = [...ids];
  const old: string[] = [];
  await Promise.all(
    Array.from({ length: TOGETHER }, async () => {
      for (let id = left.shift(); id; id = left.shift()) {
        const page = await ask(`/u/${id}/`)
          .then((r) => (r.ok ? r.text() : ""))
          .catch(() => "");
        if (page.includes(kept!.pages[id]!)) done.pages[id] = kept!.pages[id]!;
        else old.push(id);
      }
    }),
  );
  return old;
}

let old = await open(todo);
if (old.length) {
  // A page someone opened in the very second of the switch can have been drawn from the release before and kept as new.
  await ask("/internal/release", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ again: old }),
  });
  old = await open(old);
}
writeFileSync(file, JSON.stringify(done));
if (todo.length)
  console.log(
    `ready: ${todo.length - old.length} profiles in ${Math.round((Date.now() - started) / 1000)} s${old.length ? `, ${old.length} not yet` : ""}`,
  );
