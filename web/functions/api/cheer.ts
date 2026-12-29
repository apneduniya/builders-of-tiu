// POST /api/cheer { repo, on, note }: one cheer each, and what they liked. Sending it again changes the note.
import { talkTag } from "../../../pipeline/src/talk";
import { Cheer, wrongWith } from "../../../pipeline/src/talk-schema";
import { asker } from "../../server/asker";
import {
  body,
  type Ctx,
  error,
  json,
  limited,
  sameOrigin,
} from "../../server/core";
import { isCrew, projectOf, talkFor } from "../../server/talk";

export const onRequestPost = async ({ request, env, redraw }: Ctx) => {
  if (!sameOrigin(request))
    return error("origin", 403, "Use the button on the site.");
  const c = await asker(env, request);
  if (!c) return error("signed-out", 401, "Connect your GitHub to cheer.");
  if (await limited(env, request, "cheer", 200, c.github_id))
    return error("busy", 429, "That's a lot of cheers. Try again in an hour.");
  const sent = Cheer.safeParse(await body(request, 500));
  if (!sent.success)
    return json({ error: "invalid", ...wrongWith(sent.error) }, 400);
  const { repo, on: cheers, note } = sent.data;
  const on = await projectOf(env, repo);
  if (!on) return error("missing", 404, "That project isn't here.");
  if (cheers && isCrew(on, c))
    return error("own", 403, "You built this one, so others get to cheer it.");
  const key = repo.toLowerCase();
  await (cheers
    ? env.DB.prepare(
        "INSERT INTO cheers (repo, github_id, note, at) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(repo, github_id) DO UPDATE SET note = ?3",
      ).bind(key, c.github_id, note, new Date().toISOString())
    : env.DB.prepare(
        "DELETE FROM cheers WHERE repo = ?1 AND github_id = ?2",
      ).bind(key, c.github_id)
  ).run();
  await redraw([talkTag(key), "cheers"]);
  return json(await talkFor(env, repo, on, c));
};
