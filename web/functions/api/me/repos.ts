// GET /api/me/repos: the signed-in owner's public repos, to pick their profile's projects from (ADR 0014).
import {
  type Ctx,
  claimWithin,
  error,
  json,
  signedSession,
} from "../../../server/core";
import { publicRepos } from "../../../server/upstream";

export const onRequestGet = async ({ request, env }: Ctx) => {
  const s = await signedSession(env, request);
  const { c, busy } = await claimWithin(env, s, "repos", 60);
  if (!c) return error("signed-out", 401, "Sign in again to pick projects.");
  if (busy) return error("busy", 429, "Too many tries. Try again in an hour.");
  try {
    return json({ repos: await publicRepos(env, c.login) });
  } catch (e) {
    console.error("repos", (e as Error).message);
    return error("github", 502, "GitHub didn't answer. Try again in a minute.");
  }
};
