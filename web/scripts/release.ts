// Publishes the pipeline's results to the live site, without a build (ADR 0015):
//   bun scripts/release.ts --bucket <name> --site <https://...> [--data ../data/public] [--pictures ./public] [--only-new]
// Uploads one immutable releases/<version>.json and any new pictures, then asks the site to switch to it.
// Needs CLOUDFLARE_API_TOKEN and RELEASE_KEY in the environment; neither is ever printed.
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join } from "node:path";
import { parseArgs } from "node:util";
import { type Unsafe, withoutUnsafe } from "@pipeline/safe-links";
import { type Intro, withIntros } from "@pipeline/submitted";
import { S3Client } from "bun";
import sharp from "sharp";
import type { Listed } from "../server/talk";
import { claimIndexOf } from "../src/lib/claim-index";
import { frameOf } from "../src/lib/frame";
import { listingsOf } from "../src/lib/listings";
import { stampOf, stampsOf } from "../src/lib/profile";
import type { Release } from "../src/lib/release";
import { sharedStampsOf } from "../src/lib/shared-pages";
import * as bucket from "./bucket";
import { type Kept, keptFile, sharedNews } from "./kept";

const { values: arg } = parseArgs({
  options: {
    bucket: { type: "string" },
    site: { type: "string" },
    data: {
      type: "string",
      default: join(import.meta.dir, "../../data/public"),
    },
    private: {
      type: "string",
      default: join(import.meta.dir, "../../data/private"),
    },
    pictures: {
      type: "string",
      default: process.env.PICTURES_DIR || join(import.meta.dir, "../public"),
    },
    og: {
      type: "string",
      default: join(import.meta.dir, "../src/features/og"),
    },
    "no-pictures": { type: "boolean", default: false },
    force: { type: "boolean", default: false },
  },
});
const token = process.env.CLOUDFLARE_API_TOKEN;
const key = process.env.RELEASE_KEY;
if (!arg.bucket || !arg.site || !token || !key)
  throw new Error(
    "needs --bucket, --site, CLOUDFLARE_API_TOKEN and RELEASE_KEY",
  );

/** The network drops one now and then; a release shouldn't fail for it. */
async function kept<T>(
  what: string,
  f: () => Promise<T>,
  most = 4,
): Promise<T> {
  for (let tries = 1; ; tries++)
    try {
      return await f();
    } catch (e) {
      if (tries === most)
        throw new Error(
          `${what}: ${(e as { code?: string }).code ?? ""} ${(e as Error).message}`,
        );
      await Bun.sleep(300 * 2 ** tries);
    }
}
async function cf<T>(path: string): Promise<T> {
  const r = await kept(`cloudflare ${path.split("/")[1]}`, () =>
    fetch(`https://api.cloudflare.com/client/v4${path}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(5_000),
    }),
  );
  const b = (await r.json()) as { success: boolean; result: T };
  if (!b.success)
    throw new Error(`cloudflare ${path.split("/")[1]}: ${r.status}`);
  return b.result;
}

const started = Date.now();
const [account] = await cf<{ id: string }[]>("/accounts");
// a token belongs to the account or to a person, and each is asked about in its own place
const { id: tokenId } = await cf<{ id: string }>(
  `/accounts/${account!.id}/tokens/verify`,
).catch(() => cf<{ id: string }>("/user/tokens/verify"));
// an API token's S3 credentials (developers.cloudflare.com/r2/api/tokens)
const r2 = {
  accessKeyId: tokenId,
  secretAccessKey: createHash("sha256").update(token).digest("hex"),
  endpoint: `https://${account!.id}.r2.cloudflarestorage.com`,
  bucket: arg.bucket,
};

// Each of these is safe to repeat: a try sends the same bytes under the same name as the one before it, and deleting twice
// is the same as once. current.json is never written here, only by the site (goLive in worker.ts).
/** `together`: how many go at once. They share the line, so each may take that much longer. */
const put = (key: string, body: string | Buffer, type?: string, together = 1) =>
  kept(`upload ${key}`, () =>
    bucket.put(
      r2,
      key,
      body,
      type,
      bucket.patience(Buffer.byteLength(body) * together),
    ),
  );
const drop = (key: string) =>
  kept(`delete ${key}`, () => bucket.remove(r2, key));

async function pool<T>(items: T[], n: number, f: (x: T) => Promise<void>) {
  const left = [...items];
  await Promise.all(
    Array.from({ length: n }, async () => {
      for (let x = left.shift(); x !== undefined; x = left.shift()) await f(x);
    }),
  );
}

type Sent = Record<string, string>;
/** What this bucket has been sent, by name, with each file's size and time: asking R2 for every file takes longer than a release. */
const ledger = join(arg.data!, "..", "cache", `sent-${arg.bucket}.json`);
const stamp = (file: string) => {
  const s = statSync(file);
  return `${s.size} ${Math.round(s.mtimeMs)}`;
};

/** Sends what is new, and deletes what is gone here: the photo of someone who was taken off goes too. */
async function pictures(
  hidden: Set<string>,
): Promise<{ sent: number; gone: number }> {
  const TYPE: Record<string, string> = {
    webp: "image/webp",
    png: "image/png",
    svg: "image/svg+xml",
    ico: "image/x-icon",
    jpg: "image/jpeg",
  };
  const before: Sent = existsSync(ledger)
    ? JSON.parse(readFileSync(ledger, "utf8"))
    : {};
  const files: { key: string; file: string; type?: string }[] = [];
  for (const dir of ["avatars", "projects", "favicons"]) {
    const from = join(arg.pictures!, dir);
    if (!existsSync(from)) continue;
    for (const f of readdirSync(from)) {
      const type = TYPE[f.split(".").at(-1)!];
      if (type && !hidden.has(`${dir}/${f}`))
        files.push({ key: `${dir}/${f}`, file: join(from, f), type });
    }
  }
  for (const dir of ["fonts", "assets"])
    for (const f of readdirSync(join(arg.og!, dir)))
      files.push({ key: `og/${dir}/${f}`, file: join(arg.og!, dir, f) });

  // share images can't read WebP, so each person's photo is kept as a JPEG too
  const portrait = (key: string) => {
    const id = key.match(/^avatars\/(.+)-256\.webp$/)?.[1];
    return id && `og/people/${id}.jpg`;
  };
  const now: Sent = {};
  let sent = 0;
  const TOGETHER = 24;
  await pool(files, TOGETHER, async ({ key, file, type }) => {
    const mark = stamp(file);
    if (before[key] !== mark) {
      const body = readFileSync(file);
      await put(key, body, type, TOGETHER);
      const jpeg = portrait(key);
      if (jpeg)
        await put(
          jpeg,
          await sharp(body)
            .flatten({ background: "#fff" })
            .jpeg({ quality: 86 })
            .toBuffer(),
          "image/jpeg",
          TOGETHER,
        );
      sent++;
    }
    now[key] = mark;
  });
  const gone = Object.keys(before).filter((k) => !(k in now));
  // a missing folder is a mistake, not a thousand people leaving
  if (gone.length > 20 && gone.length > Object.keys(before).length * 0.1)
    throw new Error(
      `${gone.length} pictures are missing here: nothing deleted`,
    );
  await pool(gone, 8, async (k) => {
    await drop(k);
    const jpeg = portrait(k);
    if (jpeg) await drop(jpeg);
  });
  if (sent || gone.length) {
    mkdirSync(dirname(ledger), { recursive: true });
    writeFileSync(ledger, JSON.stringify(now));
  }
  return { sent, gone: gone.length };
}

const read = <T>(dir: string, file: string): T | null =>
  existsSync(join(dir, file))
    ? (JSON.parse(readFileSync(join(dir, file), "utf8")) as T)
    : null;

const all = read<Release["snapshot"]>(arg.data!, "snapshot.json");
if (!all || all.schema !== 2 || !all.people.length)
  throw new Error("no usable snapshot");
const everything = {
  snapshot: all,
  feed: read<Release["feed"]>(arg.data!, "activity.json") ?? {
    schema: 1,
    generatedAt: new Date(0).toISOString(),
    days: 30,
    events: [],
  },
  projects: withIntros(
    read<Release["projects"]>(arg.data!, "projects.json") ?? {},
    read<Record<string, { intro: Intro | null }>>(arg.private!, "picks.json") ??
      {},
  ),
  hackathons: read<Release["hackathons"]>(arg.data!, "hackathons.json"),
  repo: read<Release["repo"]>(arg.data!, "repo.json"),
  added: read<Release["added"]>(arg.private!, "submitted.json") ?? [],
  removed: read<string[]>(arg.private!, "removed.json") ?? [],
};
// links Google warns about never leave here, nor do pictures of those sites (pipeline/src/safe-links.ts)
const body = withoutUnsafe(
  everything,
  read<Unsafe>(join(arg.data!, "..", "cache"), "unsafe-links.json") ?? {
    urls: [],
    hosts: [],
  },
);
const { snapshot } = body;
// what everyone's own page shows, as a code each: the ones that are the same as in the live release stay as they are
const pages = stampsOf(body);
const frame = stampOf(frameOf(body));
// the same for a few shared pages. If it fails the release goes out without, and they are drawn again as if all had changed
let shared: Record<string, string> | undefined;
try {
  shared = sharedStampsOf(body);
} catch (e) {
  console.error(`shared pages not compared: ${(e as Error).message}`);
}
const hidden = new Set(
  Object.entries(everything.projects).flatMap(([k, p]) =>
    p.shot && !body.projects[k]?.shot ? [`projects/${p.shot}`] : [],
  ),
);
const hash = createHash("sha256")
  .update(JSON.stringify(body))
  .digest("hex")
  .slice(0, 10);
const version = `${new Date().toISOString().replace(/[-:]|\.\d+Z$/g, "")}-${hash}`;

// The data doesn't pass the browser tests on its way out, so a release that lost people is stopped here.
// Without an answer nobody knows how many are live, so then nothing is released either.
const current = await kept("read current.json", () =>
  bucket.get(r2, "current.json"),
);
let was: { version: string; people?: number } | null = null;
try {
  was = JSON.parse(current ?? "null");
} catch {
  // a broken one is replaced by this release
}
const people = snapshot.people.length;
if (!arg.force && was?.people && people < was.people * 0.95)
  throw new Error(
    `${people} people, but ${was.people} are live: not released. If that is right, run again with --force`,
  );

// pictures first, so no page ever points at one that isn't there yet
const pics = arg["no-pictures"] ? { sent: 0, gone: 0 } : await pictures(hidden);
const t = Date.now();
await Promise.all([
  put(
    `releases/${version}.json`,
    JSON.stringify({ version, ...body, pages: { ...pages, ...shared } }),
    "application/json",
  ),
  put(
    "claim-index.json",
    JSON.stringify(claimIndexOf(snapshot.people)),
    "application/json",
    3,
  ),
  // which projects can be cheered and talked about, and who built them (server/talk.ts)
  put(
    "listed.json",
    JSON.stringify({
      projects: Object.fromEntries(
        listingsOf(body).map((l) => [
          l.full.toLowerCase(),
          {
            person: l.person.id,
            crew: [
              l.person.github,
              ...(l.project.contributors ?? []).map((c) => c.login),
            ].flatMap((x) => (x ? [x.toLowerCase()] : [])),
          },
        ]),
      ),
      gone: body.removed.flatMap((p) => p.match(/^\/u\/([^/]+)\/$/)?.[1] ?? []),
    } satisfies Listed),
    "application/json",
  ),
  // for the project form, which has no use for the rest of a release
  put(
    "intros.json",
    JSON.stringify(
      Object.fromEntries(
        Object.entries(body.projects).flatMap(([k, p]) =>
          p.intro ? [[k.toLowerCase(), p.intro]] : [],
        ),
      ),
    ),
    "application/json",
    3,
  ),
]);
const uploaded = Date.now();

const file = keptFile(arg.data!, arg.bucket);
const last = read<Kept>(dirname(file), basename(file));
// only a comparison with exactly what is live says anything
const known = last && was && last.version === was.version ? last : null;
const changed = known
  ? [...new Set([...Object.keys(pages), ...Object.keys(known.pages)])].filter(
      (id) => pages[id] !== known.pages[id],
    )
  : null;
const news = sharedNews(shared, frame, known);
// going live twice is the same as once
const live = await kept(
  "going live",
  () =>
    fetch(new URL("/internal/release", arg.site), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        version,
        people,
        ...(known && { profiles: changed, frame: frame !== known.frame }),
        ...(news.pages && { pages: news.pages }),
      }),
      signal: AbortSignal.timeout(30_000),
    }),
  2,
);
if (!live.ok)
  throw new Error(
    `the site refused the release: ${live.status} ${(await live.text()).slice(0, 200)}`,
  );
const switched = Date.now();
mkdirSync(dirname(file), { recursive: true });
writeFileSync(
  file,
  JSON.stringify({
    version,
    pages,
    shared,
    late: news.late,
    frame,
    all: known ? known.all : version,
  } satisfies Kept),
);

// Old releases still name people who have left: a day of them is enough to go back to. It is live already, so tidying up
// that fails waits for the next release.
try {
  const dayAgo = Date.now() - 86_400_000;
  // only fetch can be stopped, and it can't ask for a list: this one is left behind, and ends with the process below
  const { contents = [] } = await Promise.race([
    new S3Client(r2).list({ prefix: "releases/", maxKeys: 1000 }),
    Bun.sleep(bucket.patience(0)).then(() => {
      throw new Error("no answer");
    }),
  ]);
  const old = contents.filter(
    (o) =>
      !o.key.includes(version) &&
      !(was && o.key.includes(was.version)) &&
      Date.parse(String(o.lastModified)) < dayAgo,
  );
  await pool(old, 8, (o) => drop(o.key));
} catch (e) {
  console.error(`old releases not deleted: ${(e as Error).message}`);
}
console.log(
  `live: ${version} · ${people} people · ${changed ? `${changed.length} profiles` : "all profiles"} · ${news.pages ? `${news.pages.length} shared pages` : "all shared pages"} · ${pics.sent} pictures sent, ${pics.gone} deleted · upload ${uploaded - t} ms · switch ${switched - uploaded} ms · all ${Date.now() - started} ms`,
);
// a list that never came would keep this open for minutes, and the watcher waits for it
process.exit();
