// Comments on a project (ADR 0019).
//   POST { repo, parent, text }   say something, or answer someone; shows at once
//   PATCH { id }                  report one: Adarsh hears of it
//   DELETE ?id=                   take one away: your own, or any on your project
import { talkTag } from "../../../pipeline/src/talk";
import {
  NewComment,
  Report,
  wrongWith,
} from "../../../pipeline/src/talk-schema";
import { asker } from "../../server/asker";
import {
  body,
  type Ctx,
  error,
  json,
  limited,
  sameOrigin,
} from "../../server/core";
import { projectOf, takeAway, talkFor } from "../../server/talk";

type Row = { repo: string; parent: string | null; github_id: string | null };
const rowOf = (env: Ctx["env"], id: string) =>
  env.DB.prepare("SELECT repo, parent, github_id FROM comments WHERE id = ?1")
    .bind(id)
    .first<Row>();
const MISSING = "That comment isn't here any more.";

export const onRequestPost = async ({ request, env, redraw }: Ctx) => {
  if (!sameOrigin(request))
    return error("origin", 403, "Use the form on the site.");
  const c = await asker(env, request);
  if (!c) return error("signed-out", 401, "Connect your GitHub to comment.");
  if (await limited(env, request, "comment", 20, c.github_id))
    return error("busy", 429, "That's a lot at once. Try again in an hour.");
  const sent = NewComment.safeParse(await body(request, 4_000));
  if (!sent.success)
    return json({ error: "invalid", ...wrongWith(sent.error) }, 400);
  const { repo, text } = sent.data;
  const key = repo.toLowerCase();
  const on = await projectOf(env, repo);
  if (!on) return error("missing", 404, "That project isn't here.");
  let { parent } = sent.data;
  if (parent) {
    const to = await rowOf(env, parent);
    if (!to?.github_id || to.repo !== key)
      return error("missing", 409, MISSING);
    // an answer to an answer joins the same thread
    parent = to.parent ?? parent;
  }
  // pressed twice, or the same words left everywhere
  const again = await env.DB.prepare(
    "SELECT COUNT(*) AS n FROM comments WHERE github_id = ?1 AND text = ?2 AND at > ?3",
  )
    .bind(c.github_id, text, new Date(Date.now() - 86_400_000).toISOString())
    .first<{ n: number }>();
  if (again?.n)
    return json(
      {
        error: "invalid",
        field: "text",
        message: "You've said exactly that already.",
      },
      409,
    );
  const id = [...crypto.getRandomValues(new Uint8Array(16))]
    .map((x) => "abcdefghijklmnopqrstuvwxyz012345"[x % 32])
    .join("");
  await env.DB.prepare(
    "INSERT INTO comments (id, repo, parent, github_id, text, at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
  )
    .bind(id, key, parent, c.github_id, text, new Date().toISOString())
    .run();
  await redraw([talkTag(key)]);
  return json(await talkFor(env, repo, on, c));
};

export const onRequestPatch = async ({ request, env }: Ctx) => {
  if (!sameOrigin(request))
    return error("origin", 403, "Use the button on the site.");
  const c = await asker(env, request);
  if (!c) return error("signed-out", 401, "Connect your GitHub to report it.");
  if (await limited(env, request, "report", 20, c.github_id))
    return error("busy", 429, "Too many reports. Try again in an hour.");
  const sent = Report.safeParse(await body(request, 200));
  if (!sent.success)
    return json({ error: "invalid", ...wrongWith(sent.error) }, 400);
  if (!(await rowOf(env, sent.data.id))?.github_id)
    return error("missing", 404, MISSING);
  await env.DB.prepare(
    "INSERT OR IGNORE INTO reports (comment, github_id, at) VALUES (?1, ?2, ?3)",
  )
    .bind(sent.data.id, c.github_id, new Date().toISOString())
    .run();
  return json({ ok: true });
};

export const onRequestDelete = async ({ request, env, redraw }: Ctx) => {
  if (!sameOrigin(request))
    return error("origin", 403, "Use the button on the site.");
  const c = await asker(env, request);
  if (!c) return error("signed-out", 401, "Sign in again to delete this.");
  const sent = Report.safeParse({
    id: new URL(request.url).searchParams.get("id"),
  });
  const row = sent.success ? await rowOf(env, sent.data.id) : null;
  if (!sent.success || !row?.github_id) return error("missing", 404, MISSING);
  const on = await projectOf(env, row.repo);
  if (row.github_id !== c.github_id && on?.person !== c.person_id)
    return error("not-yours", 403, "Only its writer or the maker can do that.");
  await env.DB.batch(takeAway(env, sent.data.id));
  await redraw([talkTag(row.repo)]);
  return on
    ? json(await talkFor(env, row.repo, on, c))
    : error("missing", 404, "That project isn't here.");
};
