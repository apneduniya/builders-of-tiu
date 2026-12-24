// GET /api/me/repos: the signed-in owner's public repos, to pick their profile's projects from (ADR 0014).
import {
  type Ctx,
  currentClaim,
  error,
  json,
  limited,
} from "../../../server/core";
import { publicRepos } from "../../../server/upstream";

export const onRequestGet = async ({ request, env }: Ctx) => {
  const c = await currentClaim(env, request);
  if (!c) return error("signed-out", 401, "Sign in again to pick projects.");
  if (await limited(env, request, "repos", 60, c.github_id))
    return error("busy", 429, "Too many tries. Try again in an hour.");
  try {
    return json({ repos: await publicRepos(env, c.login) });
  } catch (e) {
    console.error("repos", (e as Error).message);
    return error("github", 502, "GitHub didn't answer. Try again in a minute.");
  }
};
