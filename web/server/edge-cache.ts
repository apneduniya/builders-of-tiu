// Cloudflare's cache in front of this Worker (Workers Cache, ADR 0015): a page it holds is sent without starting the Worker.
// It is on only where the config has both `cache.enabled` and EDGE_CACHE. Without them nothing here changes an answer.
// EDGE_CACHE says how much is kept, a step at a time (stepOf), and the secret EDGE_CACHE_OFF ends it at once.
//
// It also keeps answers that say nothing about it, a 200 for two hours. So every answer says: "no", unless its address is one
// of ours below, and those carry the tags they are drawn from (src/lib/release.ts), by which they are thrown away.
// https://developers.cloudflare.com/workers/cache/
import type { Env } from "./core";
import { BOARD } from "./live";
import { tagsOf } from "./tags-of";

export const PURGE = "/internal/purge";

/** Said to Cloudflare alone, which takes it off again: browsers keep the rule they have (src/lib/browser-copy.ts). */
const RULE = "Cloudflare-CDN-Cache-Control";
/** `must-revalidate`: when the Worker fails, an old page isn't sent in its place. */
const keepFor = (seconds: number) =>
  `public, max-age=${seconds}, must-revalidate`;

/**
 * How much is kept, by EDGE_CACHE:
 *   "1"  three pages that show nobody's profile, for a minute
 *   "2"  every page, list and picture below, for a minute: as long as an old one can be seen if throwing away fails
 *   "3"  the same for an hour, and pictures for ten minutes, as in pictures.ts
 * Anything else, or EDGE_CACHE_OFF, is 0: every answer says no. That one is a secret, so setting it makes a new version of
 * the Worker, and a new version sees none of the copies there are (docs/OPERATIONS.md).
 */
export const stepOf = (env: Env): number =>
  !env.EDGE_CACHE_OFF && /^[123]$/.test(env.EDGE_CACHE ?? "")
    ? Number(env.EDGE_CACHE)
    : 0;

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

const FIRST =
  /^\/(?:method|coding-at-tiu|hackathons)\/(?:opengraph-image\/?)?$/;
const PICTURE = /^\/(?:avatars|projects|favicons|uploads)\/[\w.-]+\.\w+$/;
/** Someone's photo, or a picture they added: goes when their page does. */
const THEIRS = /^\/(?:avatars|uploads)\/([\w.-]{1,80})-[a-z0-9]+\.\w+$/;

/**
 * How long after throwing pages away it is done once more, and how slow an answer may be and still be kept. A page that was
 * being drawn during a change can arrive just after its copy was thrown away, and would stay. The second time comes after
 * the slowest that is kept, with two seconds to spare for the way there.
 */
export const AGAIN = 5_000;
export const SLOW = 3_000;

/** What Next says an answer depends on, that isn't in each copy's name. */
const unnamed = (res: Response) => {
  const ours = new Set([...VARY.toLowerCase().split(", "), "accept-encoding"]);
  return (res.headers.get("vary") ?? "")
    .toLowerCase()
    .split(",")
    .map((v) => v.trim())
    .some((v) => v && !ours.has(v));
};

/** Says to Cloudflare whether to keep this answer. `asked` is when it was asked for, and `sure` whether its tags could be. */
export async function kept(
  req: Request,
  res: Response,
  { step, asked, sure = true }: { step: number; asked: number; sure?: boolean },
): Promise<Response> {
  const { pathname } = new URL(req.url);
  const said = (
    rule: string,
    more: Record<string, string> = {},
    body: BodyInit | null = res.body,
  ) => {
    const out = new Response(body, res);
    for (const [k, v] of Object.entries({ ...more, [RULE]: rule }))
      out.headers.set(k, v);
    return out;
  };
  const rule = res.headers.get("cache-control") ?? "";
  if (
    !step ||
    (step === 1 && !FIRST.test(pathname)) ||
    (req.method !== "GET" && req.method !== "HEAD") ||
    // "nothing changed" (304) belongs to a page that is kept, and has to say the same
    (res.status !== 200 && res.status !== 304) ||
    // it has to say itself that it is for everyone
    !/\bpublic\b|s-maxage/.test(rule) ||
    /no-store|no-cache|private/.test(rule) ||
    res.headers.has("set-cookie") ||
    res.headers.get("x-opennext-cache") === "STALE" ||
    ["authorization", "x-prerender-revalidate"].some((h) => req.headers.has(h))
  )
    return said("no-store");
  if (PICTURE.test(pathname)) {
    const [, id] = pathname.match(THEIRS) ?? [];
    return said(
      keepFor(step === 3 ? 600 : 60),
      id ? { "Cache-Tag": `owner:${id}` } : {},
    );
  }
  const tags = tagsOf(pathname);
  if (!tags || !sure || unnamed(res)) return said("no-store");
  // to its end: it is stored when all of it is there, and that is what has to come before the second time (AGAIN)
  const body = res.body && (await res.arrayBuffer());
  if (Date.now() - asked > SLOW) return said("no-store", {}, body);
  return said(
    keepFor(step === 3 ? 3600 : 60),
    { "Cache-Tag": tags.join(","), Vary: VARY },
    body,
  );
}

/**
 * The adapter takes "the tags can't be asked" for "nothing changed", and sends the page it has. That is right for one visit,
 * but such a page must not be kept for everyone. So whoever answers from this `env` can be asked afterwards if that happened.
 */
export function watched(env: Env): { env: Env; failed: () => boolean } {
  const tags = env.NEXT_TAG_CACHE_DO_SHARDED;
  let failed = false;
  if (!tags) return { env, failed: () => failed };
  type Methods = Record<PropertyKey, (...given: unknown[]) => unknown>;
  /** the same object, with what its methods do gone through `how` */
  const like = <T extends object>(
    of: T,
    how: (name: PropertyKey, run: () => unknown) => unknown,
  ) =>
    new Proxy(of, {
      get: (_, name) =>
        typeof Reflect.get(of, name) === "function"
          ? (...given: unknown[]) =>
              how(name, () => (of as unknown as Methods)[name]!(...given))
          : Reflect.get(of, name),
    });
  const ask = async (_: PropertyKey, run: () => unknown) => {
    try {
      return await run();
    } catch (e) {
      failed = true;
      throw e;
    }
  };
  return {
    env: {
      ...env,
      NEXT_TAG_CACHE_DO_SHARDED: like(tags, (name, run) =>
        name === "get" ? like(run() as object, ask) : run(),
      ),
    },
    failed: () => failed,
  };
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
 * throws: what changed is saved, and a copy's own end (stepOf) is the end of it whatever happens.
 */
export async function forget(
  env: Env,
  ctx: ExecutionContext,
  origin: string,
  tags: string[],
) {
  const step = stepOf(env);
  // the first step keeps no page of one person, so what they save costs none of the account's tries
  if (step === 1) tags = tags.filter((t) => !/^(owner:|profiles$)/.test(t));
  if (!step || !tags.length) return;
  await Promise.all([
    purge(ctx, tags),
    env.LIVE.get(env.LIVE.idFromName(BOARD), { locationHint: "apac" })
      .fetch(origin + PURGE, {
        method: "POST",
        body: JSON.stringify(tags),
      })
      .then((r) => {
        if (!r.ok) throw new Error(`LiveBoard: ${r.status}`);
      })
      // then from here, once: nobody tries again if that is refused
      .catch((e) => {
        console.error("the second time isn't LiveBoard's", tags, e);
        ctx.waitUntil(
          new Promise((r) => setTimeout(r, AGAIN)).then(() => purge(ctx, tags)),
        );
      }),
  ]);
}

/**
 * POST /internal/purge, from LiveBoard: only what answers visitors can throw away what they are sent. Then it asks for the
 * main pages and the changed profiles like a visitor would, so that new copies are there before one comes. Only where they
 * stay for an hour: for a minute it isn't worth starting the Worker.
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
  if (self && stepOf(env) === 3)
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
