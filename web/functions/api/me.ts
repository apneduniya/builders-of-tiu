// GET /api/me: the signed-in owner's settings. PATCH /api/me: change them (spec screen 4).
import {
  body,
  type ClaimRow,
  type Ctx,
  currentClaim,
  error,
  json,
  limited,
  sameOrigin,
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

async function load({ env }: Ctx, c: ClaimRow) {
  // one trip to the database for both: from India each takes about 170 ms
  const [ch, instant] = await env.DB.batch([
    env.DB.prepare(
      "SELECT handle, code, expires_at, queued FROM lc_challenges WHERE github_id = ?1",
    ).bind(c.github_id),
    env.DB.prepare("SELECT data FROM instant WHERE github_id = ?1").bind(
      c.github_id,
    ),
  ]);
  return view(
    c,
    (ch.results[0] as Challenge) ?? null,
    (instant.results[0] as Instant) ?? null,
  );
}

export const onRequestGet = async (ctx: Ctx) => {
  const c = await currentClaim(ctx.env, ctx.request);
  // a stale session (unclaimed elsewhere) also clears the cookies, so the header stops showing "you"
  if (!c)
    return json(
      { error: "signed-out" },
      401,
      ctx.request.headers.get("cookie")?.includes("bt_in=")
        ? signOutCookies(ctx.request)
        : [],
    );
  return json(await load(ctx, c));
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
  let fresh: ClaimRow | null = c;
  if (sets.length) {
    vals.push(new Date().toISOString(), c.github_id);
    fresh = await env.DB.prepare(
      `UPDATE claims SET ${sets.join(", ")}, updated_at = ?${vals.length - 1} WHERE github_id = ?${vals.length} RETURNING *`,
    )
      .bind(...vals)
      .first<ClaimRow>();
    // they unclaimed in another tab meanwhile, so nothing was saved
    if (!fresh)
      return error("signed-out", 401, "Sign in again to change your settings.");
    await ctx.redraw(pagesFor(p, c.person_id));
  }
  return json(await load(ctx, fresh));
};
