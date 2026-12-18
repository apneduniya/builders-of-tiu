// GET /api/auth/callback: match the GitHub account to a profile (spec screens 3A–3D).
import {
  type ClaimRow,
  CONSENT_VERSION,
  COOKIE,
  type Ctx,
  claimIndex,
  clearCookie,
  configured,
  cookies,
  limited,
  redirect,
  sessionCookies,
  setCookie,
  sign,
  verify,
} from "../../../server/core";
import { exchangeCode, revoke, whoAmI } from "../../../server/upstream";

type OAuthState = {
  state: string;
  verifier: string;
  u: string;
  mode: "claim" | "signin";
  adult: boolean;
};

export const onRequestGet = async ({ request, env, waitUntil }: Ctx) => {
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
  if (await limited(env, request, "callback", 20))
    return redirect(request, "/claim/result/?r=busy", [clearOa]);

  let who: { node_id: string; login: string };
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
    if (st.u && st.u !== existing.person_id) {
      return redirect(
        request,
        `/claim/result/?r=mismatch&as=${encodeURIComponent(who.login)}&own=${existing.person_id}`,
        [clearOa, ...(await sessionCookies(env, request, existing))],
      );
    }
    return redirect(request, "/me/", [
      clearOa,
      ...(await sessionCookies(env, request, existing)),
    ]);
  }

  const index = await claimIndex(env, request);
  const own = index.byNode[who.node_id] ?? null;

  if (!own) {
    // Not on the board: offer to ask to be added (a signed 30-minute pass for the join form)
    const j = await sign(
      env.SESSION_KEY!,
      "join",
      { g: who.node_id, login: who.login },
      1800,
    );
    const joinCookie = setCookie(request, COOKIE.join, j, 1800, { path: "/" });
    if (st.u)
      return redirect(
        request,
        `/claim/result/?r=mismatch&as=${encodeURIComponent(who.login)}&own=`,
        [clearOa, joinCookie],
      );
    return redirect(request, "/claim/join/", [clearOa, joinCookie]);
  }
  if (st.u && st.u !== own)
    return redirect(
      request,
      `/claim/result/?r=mismatch&as=${encodeURIComponent(who.login)}&own=${own}`,
      [clearOa],
    );
  // Signing in without a claim yet: the consent page comes first (18+, what is shared)
  if (st.mode !== "claim" || !st.adult)
    return redirect(request, `/claim/${own}/?from=signin`, [clearOa]);

  const now = new Date().toISOString();
  const row = {
    github_id: who.node_id,
    person_id: own,
    login: who.login,
    v: 1,
  };
  const res = await env.DB.prepare(
    `INSERT INTO claims (github_id, person_id, login, claimed_at, consent_version, adult_confirmed_at, hidden, v, updated_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?4, 0, 1, ?4) ON CONFLICT DO NOTHING`,
  )
    .bind(row.github_id, row.person_id, row.login, now, CONSENT_VERSION)
    .run();
  if (!res.meta.changes)
    return redirect(request, "/claim/result/?r=error", [clearOa]);
  await env.DB.prepare("DELETE FROM join_requests WHERE github_id = ?1")
    .bind(who.node_id)
    .run();
  return redirect(request, "/me/?welcome=1", [
    clearOa,
    ...(await sessionCookies(env, request, row)),
  ]);
};
