// Cloudflare's cache in front of this Worker (Workers Cache, ADR 0015): a page it holds is sent without starting the Worker.
// It is on only where the config has both `cache.enabled` and EDGE_CACHE. Without them nothing here changes an answer.
//
// It also keeps answers that say nothing about it, a 200 for two hours. So every answer says: "no", unless its address is one
// of ours below, and those carry the tags they are drawn from (src/lib/release.ts), by which they are thrown away.
// https://developers.cloudflare.com/workers/cache/
import type { Env } from "./core";
import { BOARD } from "./live";

export const PURGE = "/internal/purge";

/** Said to Cloudflare alone, which takes it off again: browsers keep the rule they have (src/lib/browser-copy.ts). */
const RULE = "Cloudflare-CDN-Cache-Control";
/** Only for when throwing away went wrong. `must-revalidate`: when the Worker fails, an old page isn't sent in its place. */
const HOUR = "public, max-age=3600, must-revalidate";
/** Pictures have no tags. Ten minutes, as in pictures.ts, whose own copy isn't used then: the two would add up. */
const TEN_MINUTES = "public, max-age=600, must-revalidate";

/**
 * A page and the data for it share an address, so what Next tells them apart by is part of each copy's name. The last one is
 * the adapter's: it asks this Worker to draw a page again (WORKER_SELF_REFERENCE), and a copy would be no answer.
 */
const VARY =
  "RSC, Next-Router-State-Tree, Next-Router-Prefetch, Next-Router-Segment-Prefetch, Next-Url, x-prerender-revalidate";

/** What people open most, asked for again after each release so that the copy far from them is there already. */
const MAIN = [
  "/",
  "/leetcode/",
  "/activity/",
  "/students/",
  "/projects/",
  "/hackathons/",
];
/** With more people than this, whoever comes first starts the Worker: scripts/ready.ts has drawn their pages by then. */
const MOST = 20;

const PAGE =
  /^\/(?:(?:leetcode|activity|students|projects|hackathons|method|coding-at-tiu)\/|hackathons\/[\w-]+\/)?(?:opengraph-image\/?)?$/;
const LIST =
  /^\/(?:rows\/(?:github|leetcode)\/?|(?:search-index|claim-index|feed|feed-keys)\.json|activity\.xml)$/;
const PERSON =
  /^\/u\/([\w.-]{1,80})\/(?:badge\.png|(?:(p|e)\/[\w.-]+\/)?(?:opengraph-image\/?)?)$/;
const PICTURE = /^\/(?:avatars|projects|favicons|uploads)\/[\w.-]+\.\w+$/;

/** What a page at this address is drawn from; null when it isn't one we keep. More than it needs is safe, less is not. */
export function tagsOf(path: string): string[] | null {
  if (PAGE.test(path) || LIST.test(path)) return ["release", "frame"];
  const [, id, part] = path.match(PERSON) ?? [];
  if (!id) return null;
  // an update (/e/) is drawn from the feed, so with each release
  return [
    `owner:${id}`,
    "profiles",
    "frame",
    ...(part === "e" ? ["release"] : []),
  ];
}

/**
 * How long after throwing pages away it is done once more, and how slow an answer may be and still be kept. A page that was
 * being drawn during a change can arrive just after its copy was thrown away, and would stay. The second time comes after
 * the slowest that is kept, with two seconds to spare for the way there.
 */
export const AGAIN = 5_000;
export const SLOW = 3_000;

/** Says to Cloudflare whether to keep this answer. `ms` is how long it took. */
export function kept(req: Request, res: Response, ms: number): Response {
  const { pathname } = new URL(req.url);
  const said = (rule: string, more: Record<string, string> = {}) => {
    const out = new Response(res.body, res);
    for (const [k, v] of Object.entries({ ...more, [RULE]: rule }))
      out.headers.set(k, v);
    return out;
  };
  const rule = res.headers.get("cache-control") ?? "";
  if (
    (req.method !== "GET" && req.method !== "HEAD") ||
    // "nothing changed" (304) belongs to a page that is kept, and has to say the same
    (res.status !== 200 && res.status !== 304) ||
    !rule ||
    /no-store|private/.test(rule) ||
    res.headers.has("set-cookie") ||
    res.headers.get("x-opennext-cache") === "STALE" ||
    ["authorization", "x-prerender-revalidate"].some((h) => req.headers.has(h))
  )
    return said("no-store");
  if (PICTURE.test(pathname)) return said(TEN_MINUTES);
  const tags = tagsOf(pathname);
  if (!tags || ms > SLOW) return said("no-store");
  return said(HOUR, { "Cache-Tag": tags.join(","), Vary: VARY });
}

/** Throws away every copy with one of these tags. Whether Cloudflare took it: it allows the whole account 5 a minute, 25 at
 *  once. */
async function purge(ctx: ExecutionContext, tags: string[]): Promise<boolean> {
  if (!ctx.cache) {
    console.warn("no cache to throw copies away from (wrangler dev has none)");
    return true;
  }
  try {
    // it takes 100 tags at most, and each request counts
    const { success, errors } = await ctx.cache.purge(
      tags.length > 100 ? { purgeEverything: true } : { tags },
    );
    if (!success) console.error("copies not thrown away yet", tags, errors);
    return success;
  } catch (e) {
    console.error("copies not thrown away yet", tags, e);
    return false;
  }
}

/**
 * What these tags are on has changed: no copy of it may be sent any more. Called once the tags are written, so whoever asks
 * next gets a new page. LiveBoard (live.ts) does it again a little later, and keeps at it when Cloudflare refuses. Never
 * throws: what changed is saved, and the hour above is the end of it whatever happens.
 */
export async function forget(
  env: Env,
  ctx: ExecutionContext,
  origin: string,
  tags: string[],
) {
  if (!env.EDGE_CACHE) return;
  await Promise.all([
    purge(ctx, tags),
    env.LIVE.get(env.LIVE.idFromName(BOARD), { locationHint: "apac" })
      .fetch(origin + PURGE, {
        method: "POST",
        body: JSON.stringify(tags),
      })
      .catch((e) => console.error("copies thrown away only once", tags, e)),
  ]);
}

/**
 * POST /internal/purge, from LiveBoard: only what answers visitors can throw away what they are sent. Then it asks for the
 * main pages and the changed profiles like a visitor would, so that new copies are there before one comes.
 */
export async function purgeAgain(
  req: Request,
  env: Env,
  ctx: ExecutionContext,
): Promise<Response> {
  const tags = (await req.json()) as string[];
  if (!(await purge(ctx, tags)))
    return new Response("refused", { status: 503 });
  const people = tags.flatMap((t) =>
    t.startsWith("owner:") ? [`/u/${t.slice(6)}/`] : [],
  );
  const paths = [
    ...(tags.includes("release") ? MAIN : []),
    ...(people.length > MOST ? [] : people),
  ];
  const { origin } = new URL(req.url);
  const self = env.WORKER_SELF_REFERENCE;
  if (self)
    ctx.waitUntil(
      (async () => {
        for (const p of paths)
          await self
            .fetch(origin + p)
            .then((r) => r.arrayBuffer())
            .catch((e) => console.error("not asked for", p, e));
      })(),
    );
  return new Response("ok");
}
