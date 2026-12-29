// The site's Worker (ADR 0015): the claim API, the pipeline's pictures, and Next for every page.
// @ts-expect-error made by scripts/sheets.ts, at the end of `next build`
import sheets, { code } from "./.next/sheets.mjs";
// @ts-expect-error made by `opennextjs-cloudflare build`
import next from "./.open-next/worker.js";
import * as setup from "./functions/api/app/setup";
import * as callback from "./functions/api/auth/callback";
import * as signout from "./functions/api/auth/signout";
import * as start from "./functions/api/auth/start";
import * as cheer from "./functions/api/cheer";
import * as comments from "./functions/api/comments";
import * as join from "./functions/api/join";
import * as me from "./functions/api/me";
import * as app from "./functions/api/me/app";
import * as challenge from "./functions/api/me/leetcode/challenge";
import * as verify from "./functions/api/me/leetcode/verify";
import * as picture_ from "./functions/api/me/picture";
import * as projects from "./functions/api/me/projects";
import * as repos from "./functions/api/me/repos";
import * as unclaim from "./functions/api/me/unclaim";
import * as fresh from "./functions/api/new";
import * as posthog from "./functions/api/p/[[path]]";
import * as person from "./functions/api/person";
import * as talk from "./functions/api/talk";
import * as visit from "./functions/api/visit";
import { type Ctx, type Env, error } from "./server/core";
import { listen, tell } from "./server/live";
import {
  isInternal,
  type Next,
  outOfDate,
  redraw,
  sameKey,
} from "./server/pages";
import { picture } from "./server/pictures";
import { askFirst, ifChanged, unchanged } from "./src/lib/browser-copy";
import { painted } from "./src/lib/first-paint";

// @ts-expect-error made by `opennextjs-cloudflare build`
export { DOQueueHandler, DOShardedTagCache } from "./.open-next/worker.js";
export { LiveBoard } from "./server/live";

const pages = next as Next;

type Handler = (ctx: Ctx) => Response | Promise<Response>;
type Module = {
  onRequestGet?: Handler;
  onRequestPost?: Handler;
  onRequestPatch?: Handler;
  onRequestDelete?: Handler;
};
const API: Record<string, Module> = {
  "/api/app/setup": setup,
  "/api/auth/callback": callback,
  "/api/auth/signout": signout,
  "/api/auth/start": start,
  "/api/cheer": cheer,
  "/api/comments": comments,
  "/api/join": join,
  "/api/me": me,
  "/api/me/app": app,
  "/api/me/leetcode/challenge": challenge,
  "/api/me/leetcode/verify": verify,
  "/api/me/picture": picture_,
  "/api/me/projects": projects,
  "/api/me/repos": repos,
  "/api/me/unclaim": unclaim,
  "/api/new": fresh,
  "/api/person": person,
  "/api/talk": talk,
  "/api/visit": visit,
};
const apiFor = (path: string): Module | undefined =>
  path.startsWith("/api/p/") ? posthog : API[path.replace(/\/$/, "")];

/**
 * POST /internal/release { version, profiles, pages, frame }: the pipeline has uploaded a release; make it the live one.
 * `profiles` are the people whose own page it changes, `pages` the shared pages it changes among those that are kept, and
 * `frame` says whether the star count or the footer did (outOfDate). Without
 * a version, the live one is drawn again: what a deploy brings was drawn while it was built. { again } is for a few people's
 * own pages and nothing else (scripts/ready.ts).
 */
async function goLive(req: Request, env: Env, ctx: ExecutionContext) {
  const key = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? null;
  if (!(await sameKey(key, env.RELEASE_KEY)))
    return error("not-found", 404, "Nothing here.");
  const { version, people, ...changed } = (await req.json()) as {
    version?: unknown;
    people?: unknown;
    profiles?: unknown;
    pages?: unknown;
    frame?: unknown;
    again?: unknown;
  };
  if (version !== undefined) {
    if (typeof version !== "string" || !/^[\w.-]{1,80}$/.test(version))
      return error("invalid", 400, "Send the release's version.");
    if (!(await env.DATA.head(`releases/${version}.json`)))
      return error("missing", 409, "Upload the release first.");
    await env.DATA.put(
      "current.json",
      JSON.stringify({ version, people: Number(people) || undefined }),
    );
  }
  const { origin } = new URL(req.url);
  await redraw(pages, env, ctx, origin, outOfDate(changed));
  // the boards, where most open tabs are, before the tabs are told; any other page is drawn when it is next asked for
  await Promise.all(
    ["/", "/leetcode/"].map(async (p) =>
      (await pages.fetch(new Request(origin + p), env, ctx)).text(),
    ),
  );
  // the tabs ask for their page again (freshness.tsx)
  const tabs = version
    ? await tell(env, version as string).catch((e) => {
        console.error("tabs not told", e);
        return 0;
      })
    : 0;
  if (!changed.again)
    ctx.waitUntil(drawLater(origin, changed.frame !== false, env, ctx));
  return Response.json({ live: version ?? "again", tabs });
}

/**
 * The lists the browser fetches on its own (src/lib/query.ts), so the first to filter, search or open the settings doesn't
 * wait for one. Then, after a deploy or frame change, the two pages someone joining goes through: nothing else puts those
 * out of date. Last the pages people go to next, the menu's first. After the answer and one at a time: the pipeline
 * waits for that answer, and one that fails, or that there is no time left for (Cloudflare stops this after 30 seconds), is
 * left for whoever asks next, as it was.
 */
async function drawLater(
  origin: string,
  frame: boolean,
  env: Env,
  ctx: ExecutionContext,
) {
  const lists = ["/rows/github/", "/search-index.json", "/claim-index.json"];
  const joining = frame ? ["/claim/join/", "/welcome/"] : [];
  const linked = ["/activity/", "/projects/", "/students/"];
  for (const p of [...lists, ...joining, ...linked])
    await pages
      .fetch(new Request(origin + p), env, ctx)
      .then((r) => r.text())
      .catch((e) => console.error("not drawn", p, e));
}

/**
 * Pages end in a slash, and Next redirects an address without one. Share images and rows have always been without, so they
 * are asked for with one here rather than sending every app that previews a link on a detour.
 */
function forNext(req: Request): Request {
  const url = new URL(req.url);
  if (!/\/opengraph-image$|^\/rows\/\w+$/.test(url.pathname)) return req;
  url.pathname += "/";
  return new Request(url, req);
}

async function answer(req: Request, env: Env, ctx: ExecutionContext) {
  const { pathname: path } = new URL(req.url);
  if (path === "/api/live") return listen(req, env);
  if (path.startsWith("/api/")) {
    const handler =
      apiFor(path)?.[
        `onRequest${req.method[0]}${req.method.slice(1).toLowerCase()}` as keyof Module
      ];
    if (!handler) return error("not-found", 404, "Nothing here.");
    return handler({
      request: req,
      env,
      params: {},
      data: {},
      waitUntil: ctx.waitUntil.bind(ctx),
      // what they changed is saved by now, so a page that couldn't be redrawn is ours to hear about, not theirs
      redraw: (tags: string[]) =>
        redraw(pages, env, ctx, new URL(req.url).origin, tags).catch((e) =>
          console.error("not redrawn", tags, e),
        ),
    } as unknown as Ctx);
  }
  if (path === "/internal/release" && req.method === "POST")
    return goLive(req, env, ctx);
  // Next is only ever read from outside. Its one address that does something is ours (redraw), and it can be spelled in
  // ways this can't list: OpenNext decodes a path and unwraps /_next/data/ after us.
  if (isInternal(path) || !["GET", "HEAD"].includes(req.method))
    return error("not-found", 404, "Nothing here.");
  // docs/OPERATIONS.md: the switch that has everything sent whole again
  const whole = !!env.SEND_WHOLE;
  const shot = await picture(req, env, ctx);
  if (shot) return whole ? shot : unchanged(req, shot);
  const ask = (r: Request) => pages.fetch(forNext(r), env, ctx);
  // before the page is finished, which is most of the work of answering
  const res = whole ? await ask(req) : await ifChanged(req, ask, code);
  return askFirst(await painted(res, sheets), path);
}

export default {
  async fetch(req, env, ctx) {
    const res = await answer(req, env, ctx);
    if (!env.PREVIEW || res.webSocket) return res;
    const hidden = new Response(res.body, res);
    hidden.headers.set("X-Robots-Tag", "noindex");
    return hidden;
  },
} satisfies ExportedHandler<Env>;
