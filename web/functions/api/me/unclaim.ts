// POST /api/me/unclaim: delete everything we hold for this person and sign out every device.
import { talkTag } from "../../../../pipeline/src/talk";
import { appConfigured, uninstall } from "../../../server/app";
import {
  type Ctx,
  currentClaim,
  error,
  json,
  pageOf,
  sameOrigin,
  signOutCookies,
} from "../../../server/core";
import { forget } from "../../../server/talk";

export const onRequestPost = async ({
  request,
  env,
  waitUntil,
  redraw,
}: Ctx) => {
  if (!sameOrigin(request))
    return error("origin", 403, "Use the button on the site.");
  const c = await currentClaim(env, request);
  if (!c) return error("signed-out", 401, "Sign in again to unclaim.");
  // leaving never waits for GitHub to be well: they are told when the app is left for them to remove
  const appLeft =
    !!c.app_installation_id &&
    appConfigured(env) &&
    !(await uninstall(env, c.app_installation_id));
  const about = await forget(env, c.github_id);
  await env.DB.batch([
    env.DB.prepare("DELETE FROM claims WHERE github_id = ?1").bind(c.github_id),
    env.DB.prepare("DELETE FROM lc_challenges WHERE github_id = ?1").bind(
      c.github_id,
    ),
    env.DB.prepare("DELETE FROM instant WHERE github_id = ?1").bind(
      c.github_id,
    ),
    // one we took down stays down
    env.DB.prepare(
      "DELETE FROM projects WHERE github_id = ?1 AND off != 2",
    ).bind(c.github_id),
    env.DB.prepare("DELETE FROM join_requests WHERE github_id = ?1").bind(
      c.github_id,
    ),
  ]);
  // the pictures they added go with the projects they were for
  waitUntil(
    env.DATA.list({ prefix: `uploads/${c.person_id}-` }).then(({ objects }) => {
      const keys = objects.map((o) => o.key);
      const mine = new RegExp(`^uploads/${c.person_id}-[a-z0-9]{16}\\.`);
      return env.DATA.delete(keys.filter((k) => mine.test(k)));
    }),
  );
  await redraw([
    `owner:${await pageOf(env, c)}`,
    "release",
    "profiles",
    "cheers",
    ...about.map(talkTag),
  ]);
  return json({ ok: true, appLeft }, 200, signOutCookies(request));
};
