// DELETE /api/me/app: stop verifying private work. Uninstalls the app from the student's account too.

import { appConfigured, uninstall } from "../../../server/app";
import {
  type Ctx,
  currentClaim,
  error,
  json,
  sameOrigin,
} from "../../../server/core";

export const onRequestDelete = async ({ request, env, waitUntil }: Ctx) => {
  if (!sameOrigin(request))
    return error("origin", 403, "Use the button on the site.");
  const c = await currentClaim(env, request);
  if (!c) return error("signed-out", 401, "Sign in again.");
  if (c.app_installation_id && appConfigured(env))
    waitUntil(uninstall(env, c.app_installation_id));
  await env.DB.prepare(
    "UPDATE claims SET app_installation_id = NULL, app_installed_at = NULL, updated_at = ?1 WHERE github_id = ?2",
  )
    .bind(new Date().toISOString(), c.github_id)
    .run();
  return json({ ok: true });
};
