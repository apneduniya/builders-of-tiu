// Opens the profiles that have to be drawn again, with their projects' pages, so no visitor is the one who waits (ADR 0015):
//   bun scripts/ready.ts --bucket <name> --site <https://...> [--data ../data/public]
// After a release that is the handful it changed. After a deploy it is everyone: first whoever was opened in the last 7 days
// or is claimed, and the rest once the build has stayed for 15 minutes (ready-order.ts). It remembers which are done, so it
// can be run at any time and stopped at any time. Needs RELEASE_KEY, to have a page drawn once more when an old one came
// back, and CLOUDFLARE_API_TOKEN, to ask the database who is opened: without an answer everyone is opened at once.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { sql } from "@pipeline/lib/d1";
import { type Kept, keptFile } from "./kept";
import { type Done, order, projectsIn } from "./ready-order";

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
const before = read<Done>(file);
const fresh = before?.of !== of;

/** Whose profile was opened in the last 7 days (days are India's, as in server/visits.ts) or is claimed. */
const opened = () =>
  sql<{ id: string }>(
    "SELECT substr(page, 3) AS id FROM visits WHERE day >= date('now', '+330 minutes', '-7 days') AND page LIKE 'u/%' UNION SELECT person_id FROM claims",
  ).then(
    (rows) => (rows.length ? new Set(rows.map((r) => r.id)) : null),
    () => null,
  );
const wanted = fresh ? await opened() : null;

const started = Date.now();
const { todo, done } = order(before, {
  of,
  build: code,
  pages: kept.pages,
  wanted,
  at: started,
});
const save = () => writeFileSync(file, JSON.stringify(done));
// a deploy starts the watcher again, which stops this: the 15 minutes count from the first run all the same
if (fresh) save();

// A project's page goes out of date with its maker's profile and carries the same code. The gallery lists them; without it only
// the profiles are opened, and a project's page waits for its first visitor.
const projects = projectsIn(
  todo.length
    ? await ask("/projects/")
        .then((r) => (r.ok ? r.text() : ""))
        .catch(() => "")
    : "",
);
let drew = 0;

/** Opens these people's pages; returns whoever's still show something else. */
async function open(ids: string[]): Promise<string[]> {
  const left = [...ids];
  const old: string[] = [];
  await Promise.all(
    Array.from({ length: TOGETHER }, async () => {
      for (let id = left.shift(); id; id = left.shift()) {
        const page = await ask(`/u/${id}/`)
          .then((r) => (r.ok ? r.text() : ""))
          .catch(() => "");
        let now = page.includes(kept!.pages[id]!);
        for (const path of projects.get(id) ?? []) {
          // one that can't be opened isn't an old one: asking for it again on every run would help nobody
          const its = await ask(path)
            .then((r) => (r.ok ? r.text() : null))
            .catch(() => null);
          if (its === null) continue;
          if (its.includes(kept!.pages[id]!)) drew++;
          else now = false;
        }
        if (now) done.pages[id] = kept!.pages[id]!;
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
save();
const waiting = Object.keys(done.later ?? {}).length;
// one line: the watcher logs the last one
if (todo.length)
  console.log(
    `ready: ${todo.length - old.length} profiles${drew ? ` and ${drew} project pages` : ""} in ${Math.round((Date.now() - started) / 1000)} s${old.length ? `, ${old.length} not yet` : ""}${waiting ? `, ${waiting} wait until this build has stayed` : ""}${fresh && !wanted ? ", no list of who is opened, so everyone at once" : ""}`,
  );
