// The "Found you" page, after connecting GitHub (docs/specs/claim-profile.md, 3C). The sign-in left a signed 30-minute pass.
// GET /api/join: whose GitHub it is, and the profile it matches, if the board lists them.
// POST /api/join: makes the profile theirs. Someone who isn't listed joins the board with the next publish.
import { DEPARTMENTS, isTiu } from "../../../pipeline/src/claims-shared";
import {
  createClaim,
  type Pass,
  profileFor,
  saveElsewhere,
  validateJoin,
} from "../../server/claim";
import {
  body,
  COOKIE,
  type Ctx,
  claimIndex,
  clearCookie,
  configured,
  cookies,
  error,
  json,
  limited,
  sameOrigin,
  sessionCookies,
  verify,
} from "../../server/core";

const passOf = async ({ request, env }: Ctx) =>
  configured(env)
    ? verify<Pass>(env.SESSION_KEY!, "join", cookies(request)[COOKIE.join])
    : null;
const expired = () => error("expired", 401, "Connect GitHub again to go on.");

export const onRequestGet = async (ctx: Ctx) => {
  const pass = await passOf(ctx);
  if (!pass) return expired();
  const own = (await claimIndex(ctx.env, ctx.request)).byNode[pass.g] ?? null;
  return json({ login: pass.login, personId: own });
};

export const onRequestPost = async (ctx: Ctx) => {
  const { request, env } = ctx;
  if (!sameOrigin(request))
    return error("origin", 403, "Use the form on the site.");
  const pass = await passOf(ctx);
  if (!pass) return expired();
  if (await limited(env, request, "join", 20, pass.g))
    return error("busy", 429, "Too many tries. Try again in an hour.");
  const profile = profileFor(await claimIndex(env, request), pass);
  if (!profile)
    return error(
      "taken",
      409,
      `@${pass.login} is on the board under another GitHub account. Tell Adarsh and they'll sort it out.`,
    );
  const form = validateJoin(await body(request), profile.listed, DEPARTMENTS);
  if (!form.ok)
    return json(
      { error: "invalid", field: form.field, message: form.message },
      400,
    );
  const { college } = form.value;
  // the pass stays for its 30 minutes, so a wrong college can be put right
  if (college && !isTiu(college)) {
    await saveElsewhere(env, pass, form.value);
    return json({ ok: true, elsewhere: college });
  }
  const row = await createClaim(env, pass, profile, form.value, college);
  if (!row)
    return error("taken", 409, "Someone has already claimed this profile.");
  return json({ ok: true, personId: row.person_id }, 200, [
    clearCookie(request, COOKIE.join),
    ...(await sessionCookies(env, request, row)),
  ]);
};
