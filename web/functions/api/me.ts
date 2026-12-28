// GET /api/me: the signed-in owner's settings. PATCH /api/me: change them (spec screen 4).
import type { PinCard } from "../../../pipeline/src/claims-shared";
import {
  body,
  type ClaimRow,
  type Ctx,
  claimIndex,
  claimWithin,
  type Env,
  error,
  json,
  movedHint,
  type Rate,
  type Session,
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

const COLUMN = {
  classOf: "class_of",
  dept: "dept",
  linkedin: "linkedin",
  pins: "pins",
} as const;

/** The write. It changes nothing for a session that no longer stands or, sent together with the count, one over the limit. */
function saving(
  env: Env,
  s: Session,
  p: Patch,
  cards: PinCard[] | null,
  rate?: Rate,
) {
  const vals: unknown[] = [];
  const put = (v: unknown) => `?${vals.push(v)}`;
  const sets = Object.entries(p).map(
    ([k, v]) => `${COLUMN[k as keyof Patch]} = ${put(v)}`,
  );
  if (p.pins !== undefined)
    sets.push(`pin_cards = ${put(cards && JSON.stringify(cards))}`);
  sets.push(`updated_at = ${put(new Date().toISOString())}`);
  const only = [`github_id = ${put(s.g)}`, `v = ${put(s.v)}`];
  if (rate)
    only.push(
      `(SELECT count FROM rate WHERE key = ${put(rate.key)} AND win = ${put(rate.win)}) <= ${put(rate.max)}`,
    );
  return env.DB.prepare(
    `UPDATE claims SET ${sets.join(", ")} WHERE ${only.join(" AND ")} RETURNING *`,
  ).bind(...vals);
}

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
  const signedOut = () =>
    error("signed-out", 401, "Sign in again to change your settings.");
  const s = await signedSession(env, request);
  if (!s) return signedOut();
  // where their page is (pageOf in server/core.ts), asked for beside the database
  const index = claimIndex(env).catch(() => null);
  const parsed = validatePatch(await body(request));
  const p = parsed.ok ? parsed.value : {};
  const saves = Object.keys(p).length > 0;
  /** the save, if there is one, and what is shown beside it */
  const save = (cards: PinCard[] | null, rate?: Rate) => [
    ...(saves ? [saving(env, s, p, cards, rate)] : []),
    ...beside(env, s.g),
  ];
  // One trip for all of it. Picked projects take a second one: their cards come from GitHub, asked only once they are let in
  const { c, busy, rest } = await claimWithin(env, s, "write", 60, (_, rate) =>
    parsed.ok && !p.pins ? save(null, rate) : [],
  );
  if (!c) return signedOut();
  if (busy)
    return error("busy", 429, "Too many changes. Try again in an hour.");
  if (!parsed.ok)
    return json(
      { error: "invalid", field: parsed.field, message: parsed.message },
      400,
    );
  let got = rest;
  if (p.pins) {
    // a GitHub that doesn't answer costs the new cards, not the choice: the next release fills them in
    const names = JSON.parse(p.pins);
    const cards = await publicRepos(env, c.login)
      .then((repos) => pinCards(names, repos))
      .catch(() => null);
    got = await env.DB.batch(save(cards));
  }
  const page = (await index)?.byNode[c.github_id] ?? c.person_id;
  if (!saves) return answer(request, c, page, got);
  const [saved, ...others] = got;
  const fresh = saved?.results[0] as ClaimRow | undefined;
  // they unclaimed in another tab meanwhile, so nothing was saved
  if (!fresh) return signedOut();
  await ctx.redraw(pagesFor(p, page));
  return answer(request, fresh, page, others);
};
