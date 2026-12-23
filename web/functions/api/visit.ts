// POST /api/visit { path }: counts a page view (server/visits.ts). Always answers 204, so a page never waits or breaks.
import {
  body,
  COOKIE,
  type Ctx,
  claimIndex,
  cookies,
  error,
  limited,
  sameOrigin,
  sha256,
} from "../../server/core";
import { countVisit, isBot, istDay, profileId } from "../../server/visits";

const done = () =>
  new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });

async function count(ctx: Ctx, path: string) {
  const { env, request } = ctx;
  // high on purpose: a whole campus can share one address
  if (await limited(env, request, "visit", 3000)) return;
  const day = istDay();
  const who = (
    await sha256(
      `visit:${env.SESSION_KEY}:${day}:${request.headers.get("cf-connecting-ip") ?? "local"}:${request.headers.get("user-agent")}`,
    )
  ).slice(0, 22);
  await countVisit(env.DB, day, "*", who);
  const id = profileId(path);
  // people don't count as visitors to their own profile, and unknown ids are ignored
  if (
    id &&
    cookies(request)[COOKIE.hint] !== id &&
    Object.hasOwn((await claimIndex(env, request)).people, id)
  )
    await countVisit(env.DB, day, `u/${id}`, who);
  if (Math.random() < 0.02)
    await env.DB.prepare("DELETE FROM visit_seen WHERE day < ?1")
      .bind(day)
      .run();
}

export const onRequestPost = async (ctx: Ctx) => {
  const { env, request } = ctx;
  if (!sameOrigin(request)) return error("origin", 403, "Not from this site.");
  const b = await body<{ path?: unknown }>(request, 500);
  if (typeof b?.path !== "string" || !b.path.startsWith("/"))
    return error("invalid", 400, "Send the page's path.");
  // without the key the daily hash could be guessed back to an address, so don't count
  if (env.SESSION_KEY && !isBot(request.headers.get("user-agent")))
    ctx.waitUntil(
      count(ctx, b.path).catch((e) => console.error("visit not counted", e)),
    );
  return done();
};
