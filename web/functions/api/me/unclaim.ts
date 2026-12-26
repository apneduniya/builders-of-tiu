// POST /api/me/unclaim: delete everything we hold for this person and sign out every device.
import { appConfigured, uninstall } from "../../../server/app";
import {
  type Ctx,
  currentClaim,
  error,
  json,
  sameOrigin,
  signOutCookies,
} from "../../../server/core";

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
  if (c.app_installation_id && appConfigured(env))
    waitUntil(uninstall(env, c.app_installation_id));
  await env.DB.batch([
    env.DB.prepare("DELETE FROM claims WHERE github_id = ?1").bind(c.github_id),
    env.DB.prepare("DELETE FROM lc_challenges WHERE github_id = ?1").bind(
      c.github_id,
    ),
    env.DB.prepare("DELETE FROM instant WHERE github_id = ?1").bind(
      c.github_id,
    ),
    env.DB.prepare("DELETE FROM join_requests WHERE github_id = ?1").bind(
      c.github_id,
    ),
  ]);
  await redraw([`owner:${c.person_id}`, "release"]);
  return json({ ok: true }, 200, signOutCookies(request));
};
