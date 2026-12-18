// GET /api/app/setup?installation_id=…&setup_action=install|update — GitHub sends the student here after
// they install the app or change its repos. We only keep the installation if it is on their own account.

import { appConfigured, installationAccount } from "../../../server/app";
import {
  type Ctx,
  configured,
  currentClaim,
  limited,
  redirect,
} from "../../../server/core";

export const onRequestGet = async ({ request, env }: Ctx) => {
  if (!configured(env) || !appConfigured(env))
    return redirect(request, "/me/?app=closed#private");
  const c = await currentClaim(env, request);
  if (!c) return redirect(request, "/me/?app=signin");
  if (await limited(env, request, "app", 20, c.github_id))
    return redirect(request, "/me/?app=error#private");
  const id = Number(new URL(request.url).searchParams.get("installation_id"));
  if (!Number.isSafeInteger(id) || id <= 0)
    return redirect(request, "/me/?app=error#private");
  let account: { node_id: string; type: string } | null;
  try {
    account = await installationAccount(env, id);
  } catch (e) {
    console.error("app setup", (e as Error).message);
    return redirect(request, "/me/?app=error#private");
  }
  // installed on an organisation or on someone else's account: not this student's private work
  if (!account || account.type !== "User" || account.node_id !== c.github_id)
    return redirect(request, "/me/?app=mismatch#private");
  const now = new Date().toISOString();
  await env.DB.prepare(
    "UPDATE claims SET app_installation_id = ?1, app_installed_at = COALESCE(CASE WHEN app_installation_id = ?1 THEN app_installed_at END, ?2), updated_at = ?2 WHERE github_id = ?3",
  )
    .bind(id, now, c.github_id)
    .run();
  return redirect(request, "/me/?app=ok#private");
};
