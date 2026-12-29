// GET /api/talk?repo=owner/name: what is said about a project, with what you did when you are signed in.
// GET /api/talk: the projects you have cheered, for the gallery's hearts.
import { REPO } from "../../../pipeline/src/submitted";
import { asker } from "../../server/asker";
import { type Ctx, error, json, limited } from "../../server/core";
import { projectOf, talkFor } from "../../server/talk";

export const onRequestGet = async ({ request, env }: Ctx) => {
  const c = await asker(env, request);
  const repo = new URL(request.url).searchParams.get("repo");
  if (!repo) {
    if (!c) return error("signed-out", 401, "Sign in to see your cheers.");
    const { results } = await env.DB.prepare(
      "SELECT repo FROM cheers WHERE github_id = ?1",
    )
      .bind(c.github_id)
      .all<{ repo: string }>();
    return json({ cheered: results.map((r) => r.repo) });
  }
  // a whole campus can share one address
  if (await limited(env, request, "talk", 3000, c?.github_id))
    return error("busy", 429, "Too many tries. Try again in an hour.");
  const on = REPO.test(repo) ? await projectOf(env, repo) : null;
  if (!on) return error("missing", 404, "That project isn't here.");
  return json(await talkFor(env, repo, on, c));
};
