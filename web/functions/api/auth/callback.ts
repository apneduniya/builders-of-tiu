// GET /api/auth/callback: match the GitHub account to a profile (spec screens 3A–3D).
// A match from the consent page is claimed here; everyone else confirms on /claim/join.
import { createClaim } from "../../../server/claim";
import {
  type ClaimRow,
  COOKIE,
  type Ctx,
  claimIndex,
  clearCookie,
  configured,
  cookies,
  limited,
  pageOf,
  redirect,
  sessionCookies,
  setCookie,
  sign,
  verify,
} from "../../../server/core";
import {
  exchangeCode,
  type GitHubIdentity,
  revoke,
  whoAmI,
} from "../../../server/upstream";

type OAuthState = {
  state: string;
  verifier: string;
  u: string;
  mode: "claim" | "signin";
  adult: boolean;
  /** they pressed "Add your project" */
  add?: boolean;
};

export const onRequestGet = async ({
  request,
  env,
  waitUntil,
  redraw,
}: Ctx) => {
  if (!configured(env)) return redirect(request, "/claim/result/?r=closed");
  const q = new URL(request.url).searchParams;
  const clearOa = clearCookie(request, COOKIE.oauth, { path: "/api/auth" });
  const st = await verify<OAuthState>(
    env.SESSION_KEY!,
    "oauth",
    cookies(request)[COOKIE.oauth],
  );
  // cancelled on GitHub, expired, replayed, or someone else's link
  if (q.get("error") || !st || !q.get("code") || q.get("state") !== st.state)
    return redirect(request, "/claim/result/?r=cancelled", [clearOa]);
  if (await limited(env, request, "callback", 300))
    return redirect(request, "/claim/result/?r=busy", [clearOa]);

  let who: GitHubIdentity;
  try {
    const callback = new URL("/api/auth/callback", request.url).toString();
    const token = await exchangeCode(
      env,
      q.get("code")!,
      st.verifier,
      callback,
    );
    try {
      who = await whoAmI(env, token);
    } finally {
      waitUntil(revoke(env, token)); // nothing is kept: the grant is deleted as soon as we know who it is
    }
  } catch (e) {
    console.error("callback", (e as Error).message);
    return redirect(request, "/claim/result/?r=cancelled", [clearOa]);
  }

  // Already claimed: just sign in (also when the profile is hidden from the board)
  const existing = await env.DB.prepare(
    "SELECT * FROM claims WHERE github_id = ?1",
  )
    .bind(who.node_id)
    .first<ClaimRow>();
  if (existing) {
    if (existing.login !== who.login)
      await env.DB.prepare("UPDATE claims SET login = ?1 WHERE github_id = ?2")
        .bind(who.login, who.node_id)
        .run();
    const page = await pageOf(env, existing);
    if (st.u && st.u !== page) {
      return redirect(
        request,
        `/claim/result/?r=mismatch&as=${encodeURIComponent(who.login)}&own=${page}`,
        [clearOa, ...(await sessionCookies(env, request, existing, page))],
      );
    }
    return redirect(request, st.add ? "/projects/new/" : "/me/", [
      clearOa,
      ...(await sessionCookies(env, request, existing, page)),
    ]);
  }

  const index = await claimIndex(env);
  const own = index.byNode[who.node_id] ?? null;
  const pass = { g: who.node_id, login: who.login, email: who.email };

  // They came from their own profile's consent page, where they read what claiming does and said they are 18
  if (own && own === st.u && st.mode === "claim" && st.adult) {
    const row = await createClaim(
      env,
      pass,
      { id: own, listed: true },
      { classOf: null, dept: null },
    );
    if (!row) return redirect(request, "/claim/result/?r=error", [clearOa]);
    await redraw([`owner:${row.person_id}`, "release"]);
    return redirect(request, "/welcome/", [
      clearOa,
      ...(await sessionCookies(env, request, row)),
    ]);
  }

  // Everyone else confirms on "Found you": a signed 30-minute pass, so they don't go through GitHub twice
  const passCookie = setCookie(
    request,
    COOKIE.join,
    await sign(env.SESSION_KEY!, "join", pass, 1800),
    1800,
  );
  return redirect(
    request,
    st.u && st.u !== own
      ? `/claim/result/?r=mismatch&as=${encodeURIComponent(who.login)}&own=${own ?? ""}`
      : "/claim/join/",
    [clearOa, passCookie],
  );
};
