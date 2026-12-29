// GET /api/auth/start?u=<profile id>&mode=claim|signin&adult=1 → GitHub's consent screen (public data and email).
import {
  COOKIE,
  type Ctx,
  configured,
  limited,
  randomToken,
  redirect,
  setCookie,
  sign,
} from "../../../server/core";
import { authorizeUrl, pkcePair } from "../../../server/upstream";

/** Where they pressed it: the project form, the gallery or a project's page, and never anywhere else. */
export const backTo = (to: string | null): string | undefined =>
  to === "project"
    ? "/projects/new/"
    : to && /^\/(projects|u\/[a-z0-9-]{1,60}\/p\/[a-z0-9-]{1,140})\/$/.test(to)
      ? to
      : undefined;

export const onRequestGet = async ({ request, env }: Ctx) => {
  if (!configured(env)) return redirect(request, "/claim/result/?r=closed");
  // per address, and a whole campus on one Wi-Fi is one address
  if (await limited(env, request, "start", 300))
    return redirect(request, "/claim/result/?r=busy");
  const q = new URL(request.url).searchParams;
  const u = (q.get("u") ?? "").toLowerCase();
  const mode = q.get("mode") === "signin" ? "signin" : "claim";
  if (u && !/^[a-z0-9-]{1,60}$/.test(u))
    return redirect(request, "/claim/result/?r=error");
  // claiming needs the 18+ confirmation from the consent page; the browser enforces the checkbox, this is the backstop
  if (mode === "claim" && q.get("adult") !== "1")
    return redirect(request, u ? `/claim/${u}/?adult=missing` : "/me/");
  const state = randomToken(24);
  const { verifier, challenge } = await pkcePair();
  const oa = await sign(
    env.SESSION_KEY!,
    "oauth",
    {
      state,
      verifier,
      u,
      mode,
      adult: q.get("adult") === "1",
      to: backTo(q.get("to")),
    },
    600,
  );
  const callback = new URL("/api/auth/callback", request.url).toString();
  return redirect(request, authorizeUrl(env, callback, state, challenge), [
    setCookie(request, COOKIE.oauth, oa, 600, { path: "/api/auth" }),
  ]);
};
