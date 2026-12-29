// Deletes the drawn pages of builds nobody can be served from any more:
//   bun scripts/old-builds.ts --bucket <name> --site <https://...>     what would go and what stays; deletes nothing
//   the same with --delete, given the home page from before the deploy on its input: what scripts/deploy.sh runs
// Each deploy draws every page again into a folder of its own in the cache bucket, and only that build reads it. A page
// that isn't there is drawn when someone asks, so going back to a build that is gone costs slow first visits, not errors.
// Needs CLOUDFLARE_API_TOKEN, which is never printed.
import { createHash } from "node:crypto";
import { parseArgs } from "node:util";
import { type S3ListObjectsResponse as Part, S3Client } from "bun";

const DAY = 86_400_000;
const FOLDER = "incremental-cache/";
/** What the adapter writes, and nothing else: only a file with exactly such a name is ever deleted. */
const COPY = /^incremental-cache\/([\w-]{21})\/[0-9a-f]{64}\.(?:cache|fetch)$/;

export type Stored = { key: string; size: number; at: number };
export type Build = { id: string; keys: string[]; bytes: number; new: boolean };

/** Every file, or an error: a build whose newest files are missing from the list would look old. */
export async function everyFile(
  list: (after?: string) => Promise<Part>,
): Promise<Stored[]> {
  const files: Stored[] = [];
  let after: string | undefined;
  do {
    const part = await list(after);
    for (const o of part.contents ?? [])
      files.push({
        key: o.key,
        size: o.size ?? 0,
        at: Date.parse(String(o.lastModified)),
      });
    after = part.nextContinuationToken;
    if (part.isTruncated !== !!after)
      throw new Error("the list of files is incomplete");
  } while (after);
  return files;
}

/**
 * Which builds stay: the one the live site names, the one it named before this deploy (null: not asked), and any with a file
 * from the last 24 hours, so also one that is being uploaded. Throws when it can't be sure of those.
 */
export function sortBuilds(
  files: Stored[],
  live: string,
  before: string | null,
  now: number,
): { stay: Build[]; go: Build[] } {
  if (!Number.isFinite(now)) throw new Error("the time isn't known");
  const builds = new Map<string, Build>();
  for (const { key, size, at } of files) {
    const id = COPY.exec(key)?.[1];
    if (!id) continue;
    const b = builds.get(id) ?? { id, keys: [], bytes: 0, new: false };
    b.keys.push(key);
    b.bytes += size;
    // this way round, a time that can't be read counts as new
    if (!(at < now - DAY)) b.new = true;
    builds.set(id, b);
  }
  const all = [...builds.values()];
  const named = (page: string, what: string) => {
    const found = all.filter((b) => page.includes(b.id));
    if (found.length !== 1)
      throw new Error(
        `${what} names ${found.length} of the ${all.length} builds in the bucket, not one`,
      );
    return found[0]!;
  };
  const served = [named(live, "the live site")];
  if (before !== null)
    served.push(named(before, "the site before this deploy"));
  const stays = (b: Build) => b.new || served.includes(b);
  return { stay: all.filter(stays), go: all.filter((b) => !stays(b)) };
}

async function main() {
  const { values: arg } = parseArgs({
    options: {
      bucket: { type: "string" },
      site: { type: "string" },
      delete: { type: "boolean", default: false },
      "dry-run": { type: "boolean", default: false },
    },
  });
  const token = process.env.CLOUDFLARE_API_TOKEN;
  if (!arg.bucket || !arg.site || !token)
    throw new Error("needs --bucket, --site and CLOUDFLARE_API_TOKEN");
  const really = arg.delete && !arg["dry-run"];
  const before = !really
    ? null
    : process.stdin.isTTY
      ? ""
      : await Bun.stdin.text();

  // the same credentials as release.ts
  const cf = async <T>(path: string): Promise<T> => {
    const r = await fetch(`https://api.cloudflare.com/client/v4${path}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(10_000),
    });
    const b = (await r.json()) as { success: boolean; result: T };
    if (!b.success)
      throw new Error(`cloudflare ${path.split("/")[1]}: ${r.status}`);
    return b.result;
  };
  const [account] = await cf<{ id: string }[]>("/accounts");
  const { id: accessKeyId } = await cf<{ id: string }>(
    `/accounts/${account!.id}/tokens/verify`,
  ).catch(() => cf<{ id: string }>("/user/tokens/verify"));
  const s3 = new S3Client({
    accessKeyId,
    secretAccessKey: createHash("sha256").update(token).digest("hex"),
    endpoint: `https://${account!.id}.r2.cloudflarestorage.com`,
    bucket: arg.bucket,
  });

  // all builds side by side: a list of everything, a thousand files at a time, took 35 seconds
  const folders = await s3.list({ prefix: FOLDER, delimiter: "/" });
  if (folders.isTruncated !== false)
    throw new Error("the list of builds is incomplete");
  const lists = (folders.commonPrefixes ?? []).map(({ prefix }) =>
    everyFile((continuationToken) =>
      s3.list({ prefix, maxKeys: 1000, continuationToken }),
    ),
  );
  const files = (await Promise.all(lists)).flat();
  const home = await fetch(arg.site, { signal: AbortSignal.timeout(20_000) });
  if (!home.ok) throw new Error(`the live site answered ${home.status}`);
  // the files carry Cloudflare's time, so theirs is the clock to go by, unless ours is behind it
  const now = Math.min(Date.now(), Date.parse(home.headers.get("date") ?? ""));
  const { stay, go } = sortBuilds(files, await home.text(), before, now);

  const sum = (builds: Build[]) =>
    `${builds.length} builds, ${builds.reduce((n, b) => n + b.keys.length, 0)} files, ${(builds.reduce((n, b) => n + b.bytes, 0) / 1e9).toFixed(2)} GB`;
  if (!really) {
    for (const [what, builds] of Object.entries({ stay, go }))
      for (const b of builds)
        console.log(
          `${what.padEnd(4)} ${b.id} ${b.keys.length} files, ${(b.bytes / 1e6).toFixed(0)} MB`,
        );
    console.log(
      `old builds: would delete ${sum(go)} · would keep ${sum(stay)}. A deploy also keeps the one that was live before it`,
    );
    return;
  }
  const left = go.flatMap((b) => b.keys);
  await Promise.all(
    Array.from({ length: 24 }, async () => {
      for (let key = left.pop(); key; key = left.pop()) await s3.delete(key);
    }),
  );
  console.log(`old builds: deleted ${sum(go)} · kept ${sum(stay)}`);
}

if (import.meta.main)
  main().catch((e: Error) => {
    console.error(`old builds: stopped, ${e.message}`);
    process.exit(1);
  });
