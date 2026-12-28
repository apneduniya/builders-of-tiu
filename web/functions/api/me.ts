// GET /api/me: the signed-in owner's settings. PATCH /api/me: change them (spec screen 4).
import {
  body,
  type ClaimRow,
  type Ctx,
  claimIndex,
  currentClaim,
  type Env,
  error,
  json,
  limited,
  movedHint,
  pageOf,
  sameOrigin,
  signedSession,
  signOutCookies,
} from "../../server/core";
import {
  type Patch,
  pagesFor,
  pinCards,
  validatePatch,
  view,
} from "../../server/me";
import { publicRepos } from "../../server/upstream";

type Challenge = Parameters<typeof view>[1];
type Instant = Parameters<typeof view>[2];

// Shown beside the claim, and asked for in the same trip to the database: from India each takes about 170 ms.
const beside = (env: Env, id: string) => [
  env.DB.prepare(
    "SELECT handle, code, expires_at, queued FROM lc_challenges WHERE github_id = ?1",
  ).bind(id),
  env.DB.prepare("SELECT data FROM instant WHERE github_id = ?1").bind(id),
];

const answer = (
  request: Request,
  c: ClaimRow,
  page: string,
  [ch, instant]: D1Result[],
) =>
  json(
    view(
      c,
      (ch?.results[0] as Challenge) ?? null,
      (instant?.results[0] as Instant) ?? null,
      page,
    ),
    200,
    movedHint(request, page),
  );

export const onRequestGet = async (ctx: Ctx) => {
  const { env, request } = ctx;
  const s = await signedSession(env, request);
  // the signed cookie says whose rows to ask for; nothing of them is used unless the session still stands
  const index = s && claimIndex(env).catch(() => null);
  const [claim, ...rest] = s
    ? await env.DB.batch([
        env.DB.prepare("SELECT * FROM claims WHERE github_id = ?1").bind(s.g),
        ...beside(env, s.g),
      ])
    : [];
  const c = claim?.results[0] as ClaimRow | undefined;
  // a stale session (unclaimed elsewhere) also clears the cookies, so the header stops showing "you"
  if (!s || !c || c.v !== s.v)
    return json(
      { error: "signed-out" },
      401,
      request.headers.get("cookie")?.includes("bt_in=")
        ? signOutCookies(request)
        : [],
    );
  const page = (await index)?.byNode[c.github_id] ?? c.person_id;
  return answer(request, c, page, rest);
};

export const onRequestPatch = async (ctx: Ctx) => {
  const { request, env } = ctx;
  if (!sameOrigin(request))
    return error("origin", 403, "Use the form on the site.");
  const c = await currentClaim(env, request);
  if (!c)
    return error("signed-out", 401, "Sign in again to change your settings.");
  if (await limited(env, request, "write", 60, c.github_id))
    return error("busy", 429, "Too many changes. Try again in an hour.");
  const parsed = validatePatch(await body(request));
  if (!parsed.ok)
    return json(
      { error: "invalid", field: parsed.field, message: parsed.message },
      400,
    );
  const p = parsed.value;
  const sets: string[] = [];
  const vals: unknown[] = [];
  const col = {
    classOf: "class_of",
    dept: "dept",
    linkedin: "linkedin",
    pins: "pins",
  } as const;
  for (const [k, v] of Object.entries(p)) {
    sets.push(`${col[k as keyof Patch]} = ?${vals.length + 1}`);
    vals.push(typeof v === "boolean" ? (v ? 1 : 0) : v);
  }
  if (p.pins !== undefined) {
    // a GitHub that doesn't answer costs the new cards, not the choice: the next release fills them in
    const cards = p.pins
      ? await publicRepos(env, c.login)
          .then((repos) => pinCards(JSON.parse(p.pins!), repos))
          .catch(() => null)
      : null;
    sets.push(`pin_cards = ?${vals.length + 1}`);
    vals.push(cards && JSON.stringify(cards));
  }
  if (!sets.length)
    return answer(
      request,
      c,
      await pageOf(env, c),
      await env.DB.batch(beside(env, c.github_id)),
    );
  vals.push(new Date().toISOString(), c.github_id);
  const moved = pageOf(env, c);
  const [saved, ...rest] = await env.DB.batch([
    env.DB.prepare(
      `UPDATE claims SET ${sets.join(", ")}, updated_at = ?${vals.length - 1} WHERE github_id = ?${vals.length} RETURNING *`,
    ).bind(...vals),
    ...beside(env, c.github_id),
  ]);
  const fresh = saved?.results[0] as ClaimRow | undefined;
  // they unclaimed in another tab meanwhile, so nothing was saved
  if (!fresh)
    return error("signed-out", 401, "Sign in again to change your settings.");
  const page = await moved;
  await ctx.redraw(pagesFor(p, page));
  return answer(request, fresh, page, rest);
};
