// Publishes the pipeline's results to the live site, without a build (ADR 0015):
//   bun scripts/release.ts --bucket <name> --site <https://...> [--data ../data/public] [--pictures ./public] [--only-new]
// Uploads one immutable releases/<version>.json and any new pictures, then asks the site to switch to it.
// Needs CLOUDFLARE_API_TOKEN and RELEASE_KEY in the environment; neither is ever printed.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { S3Client } from "bun";
import sharp from "sharp";
import { claimIndexOf } from "../src/lib/claim-index";
import type { Release } from "../src/lib/release";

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
    pictures: { type: "string", default: join(import.meta.dir, "../public") },
    og: {
      type: "string",
      default: join(import.meta.dir, "../src/features/og"),
    },
    "no-pictures": { type: "boolean", default: false },
  },
});
const token = process.env.CLOUDFLARE_API_TOKEN;
const key = process.env.RELEASE_KEY;
if (!arg.bucket || !arg.site || !token || !key)
  throw new Error(
    "needs --bucket, --site, CLOUDFLARE_API_TOKEN and RELEASE_KEY",
  );

async function cf<T>(path: string): Promise<T> {
  const r = await fetch(`https://api.cloudflare.com/client/v4${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(15_000),
  });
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
const s3 = new S3Client({
  accessKeyId: tokenId,
  secretAccessKey: createHash("sha256").update(token).digest("hex"),
  endpoint: `https://${account!.id}.r2.cloudflarestorage.com`,
  bucket: arg.bucket,
});

/** The network drops one now and then; a release shouldn't fail for it. */
async function put(key: string, body: string | Buffer, type?: string) {
  for (let tries = 1; ; tries++)
    try {
      await s3.write(key, body, type ? { type } : {});
      return;
    } catch (e) {
      if (tries === 4)
        throw new Error(`upload ${key}: ${(e as Error).message}`);
      await Bun.sleep(300 * 2 ** tries);
    }
}

async function pool<T>(items: T[], n: number, f: (x: T) => Promise<void>) {
  const left = [...items];
  await Promise.all(
    Array.from({ length: n }, async () => {
      for (let x = left.shift(); x !== undefined; x = left.shift()) await f(x);
    }),
  );
}

/** every object under a prefix, with its MD5 (R2's ETag for a plain upload) */
async function listed(prefix: string) {
  const out = new Map<string, string>();
  let after: string | undefined;
  do {
    const r = await s3.list({ prefix, maxKeys: 1000, startAfter: after });
    for (const o of r.contents ?? [])
      out.set(o.key, (o.eTag ?? "").replaceAll('"', ""));
    after = r.isTruncated ? r.contents?.at(-1)?.key : undefined;
  } while (after);
  return out;
}

async function pictures() {
  const TYPE: Record<string, string> = {
    webp: "image/webp",
    png: "image/png",
    svg: "image/svg+xml",
    ico: "image/x-icon",
    jpg: "image/jpeg",
  };
  let sent = 0;
  for (const dir of ["avatars", "projects", "favicons"]) {
    const from = join(arg.pictures!, dir);
    if (!existsSync(from)) continue;
    const [there, portraits] = await Promise.all([
      listed(`${dir}/`),
      dir === "avatars" ? listed("og/people/") : new Map<string, string>(),
    ]);
    await pool(readdirSync(from), 24, async (f) => {
      const type = TYPE[f.split(".").at(-1)!];
      if (!type) return;
      const body = readFileSync(join(from, f));
      const same =
        there.get(`${dir}/${f}`) ===
        createHash("md5").update(body).digest("hex");
      if (!same) {
        await put(`${dir}/${f}`, body, type);
        sent++;
      }
      // share images can't read WebP, so each person's photo is kept as a JPEG too
      const id =
        dir === "avatars" ? f.match(/^(.+)-256\.webp$/)?.[1] : undefined;
      if (id && (!same || !portraits.has(`og/people/${id}.jpg`)))
        await put(
          `og/people/${id}.jpg`,
          await sharp(body)
            .flatten({ background: "#fff" })
            .jpeg({ quality: 86 })
            .toBuffer(),
          "image/jpeg",
        );
    });
  }
  const og = await listed("og/");
  for (const dir of ["fonts", "assets"])
    for (const f of readdirSync(join(arg.og!, dir))) {
      const body = readFileSync(join(arg.og!, dir, f));
      if (
        og.get(`og/${dir}/${f}`) !==
        createHash("md5").update(body).digest("hex")
      ) {
        await put(`og/${dir}/${f}`, body);
        sent++;
      }
    }
  return sent;
}

const read = <T>(dir: string, file: string): T | null =>
  existsSync(join(dir, file))
    ? (JSON.parse(readFileSync(join(dir, file), "utf8")) as T)
    : null;

const snapshot = read<Release["snapshot"]>(arg.data!, "snapshot.json");
if (!snapshot || snapshot.schema !== 2 || !snapshot.people.length)
  throw new Error("no usable snapshot");
const body = {
  snapshot,
  feed: read<Release["feed"]>(arg.data!, "activity.json") ?? {
    schema: 1,
    generatedAt: new Date(0).toISOString(),
    days: 30,
    events: [],
  },
  projects: read<Release["projects"]>(arg.data!, "projects.json") ?? {},
  hackathons: read<Release["hackathons"]>(arg.data!, "hackathons.json"),
  repo: read<Release["repo"]>(arg.data!, "repo.json"),
  removed: read<string[]>(arg.private!, "removed.json") ?? [],
};
const hash = createHash("sha256")
  .update(JSON.stringify(body))
  .digest("hex")
  .slice(0, 10);
const version = `${new Date().toISOString().replace(/[-:]|\.\d+Z$/g, "")}-${hash}`;

// pictures first, so no page ever points at one that isn't there yet
const sent = arg["no-pictures"] ? 0 : await pictures();
const t = Date.now();
await Promise.all([
  put(
    `releases/${version}.json`,
    JSON.stringify({ version, ...body }),
    "application/json",
  ),
  put(
    "claim-index.json",
    JSON.stringify(claimIndexOf(snapshot.people)),
    "application/json",
  ),
]);
const uploaded = Date.now();
const live = await fetch(new URL("/internal/release", arg.site), {
  method: "POST",
  headers: {
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({ version }),
  signal: AbortSignal.timeout(30_000),
});
if (!live.ok)
  throw new Error(
    `the site refused the release: ${live.status} ${(await live.text()).slice(0, 200)}`,
  );
console.log(
  `live: ${version} · ${snapshot.people.length} people · ${sent} pictures · upload ${uploaded - t} ms · switch ${Date.now() - uploaded} ms · all ${Date.now() - started} ms`,
);
