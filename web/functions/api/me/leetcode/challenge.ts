// POST /api/me/leetcode/challenge { handle }: a one-time code to put in the LeetCode summary (spec 5A).
import {
  body,
  type Ctx,
  claimWithin,
  error,
  json,
  sameOrigin,
  signedSession,
} from "../../../../server/core";
import { code, LC_HANDLE } from "../../../../server/upstream";

export const onRequestPost = async ({ request, env }: Ctx) => {
  if (!sameOrigin(request))
    return error("origin", 403, "Use the form on the site.");
  const s = await signedSession(env, request);
  const { c, busy } = await claimWithin(env, s, "lc", 10);
  if (!c) return error("signed-out", 401, "Sign in again to link LeetCode.");
  if (busy) return error("busy", 429, "Too many tries. Try again in an hour.");
  const b = await body<{ handle?: string }>(request);
  const handle = (b?.handle ?? "")
    .trim()
    .replace(/^https?:\/\/leetcode\.com\/(?:u\/)?/i, "")
    .replace(/\/$/, "");
  if (!LC_HANDLE.test(handle))
    return json(
      {
        error: "invalid",
        field: "handle",
        message:
          "Enter your LeetCode username, like the end of leetcode.com/u/your-name.",
      },
      400,
    );
  const taken = await env.DB.prepare(
    "SELECT 1 FROM claims WHERE lower(leetcode) = lower(?1) AND leetcode_verified_at IS NOT NULL AND github_id != ?2",
  )
    .bind(handle, c.github_id)
    .first();
  if (taken)
    return json(
      {
        error: "taken",
        field: "handle",
        message: "That LeetCode account is already linked to another profile.",
      },
      409,
    );
  const ch = {
    handle,
    code: code(),
    expires_at: Math.floor(Date.now() / 1000) + 1800,
  };
  await env.DB.prepare(
    "INSERT INTO lc_challenges (github_id, handle, code, expires_at, queued) VALUES (?1, ?2, ?3, ?4, 0) ON CONFLICT(github_id) DO UPDATE SET handle = ?2, code = ?3, expires_at = ?4, queued = 0",
  )
    .bind(c.github_id, ch.handle, ch.code, ch.expires_at)
    .run();
  return json({
    handle: ch.handle,
    code: ch.code,
    expiresAt: ch.expires_at,
    queued: false,
  });
};
