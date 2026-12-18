// POST /api/join: someone signed in with GitHub who isn't on the board asks to be added (spec 3C).
// GET /api/join: who is asking (from the signed 30-minute pass), so the form can show it.
import { DEPARTMENTS } from "../../../pipeline/src/claims-shared";
import {
  body,
  COOKIE,
  type Ctx,
  configured,
  cookies,
  error,
  json,
  limited,
  sameOrigin,
  verify,
} from "../../server/core";

type Pass = { g: string; login: string };

export const onRequestGet = async ({ request, env }: Ctx) => {
  const pass = configured(env)
    ? await verify<Pass>(
        env.SESSION_KEY!,
        "join",
        cookies(request)[COOKIE.join],
      )
    : null;
  if (!pass)
    return error(
      "expired",
      401,
      "Sign in with GitHub again to ask to be added.",
    );
  const existing = await env.DB.prepare(
    "SELECT status FROM join_requests WHERE github_id = ?1",
  )
    .bind(pass.g)
    .first<{ status: string }>();
  return json({ login: pass.login, status: existing?.status ?? null });
};

export const onRequestPost = async ({ request, env }: Ctx) => {
  if (!sameOrigin(request))
    return error("origin", 403, "Use the form on the site.");
  const pass = configured(env)
    ? await verify<Pass>(
        env.SESSION_KEY!,
        "join",
        cookies(request)[COOKIE.join],
      )
    : null;
  if (!pass)
    return error(
      "expired",
      401,
      "Sign in with GitHub again to ask to be added.",
    );
  if (await limited(env, request, "join", 5))
    return error("busy", 429, "Too many requests. Try again in an hour.");
  const b = await body<{
    classOf?: unknown;
    dept?: unknown;
    tiu?: unknown;
    adult?: unknown;
  }>(request);
  const year = new Date().getUTCFullYear();
  if (!b || b.tiu !== true)
    return json(
      {
        error: "invalid",
        field: "tiu",
        message: "Only Techno India University students are listed.",
      },
      400,
    );
  if (b.adult !== true)
    return json(
      {
        error: "invalid",
        field: "adult",
        message: "You need to be 18 or older to ask.",
      },
      400,
    );
  if (
    typeof b.classOf !== "number" ||
    !Number.isInteger(b.classOf) ||
    b.classOf < 2010 ||
    b.classOf > year + 6
  )
    return json(
      {
        error: "invalid",
        field: "classOf",
        message: "Pick your graduating year.",
      },
      400,
    );
  if (
    typeof b.dept !== "string" ||
    !(DEPARTMENTS as readonly string[]).includes(b.dept)
  )
    return json(
      { error: "invalid", field: "dept", message: "Pick your department." },
      400,
    );
  await env.DB.prepare(
    "INSERT INTO join_requests (github_id, login, class_of, dept, created_at, status) VALUES (?1, ?2, ?3, ?4, ?5, 'pending') ON CONFLICT(github_id) DO UPDATE SET class_of = ?3, dept = ?4, login = ?2 WHERE status = 'pending'",
  )
    .bind(pass.g, pass.login, b.classOf, b.dept, new Date().toISOString())
    .run();
  return json({ ok: true, status: "pending" });
};
