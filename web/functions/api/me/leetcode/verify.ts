// POST /api/me/leetcode/verify: is the code in the LeetCode summary? DELETE /api/me/leetcode: unlink.
import {
  type Ctx,
  claimWithin,
  currentClaim,
  error,
  json,
  sameOrigin,
  signedSession,
} from "../../../../server/core";
import { leetcodeSummary } from "../../../../server/upstream";

export const onRequestPost = async ({ request, env }: Ctx) => {
  if (!sameOrigin(request))
    return error("origin", 403, "Use the button on the site.");
  const s = await signedSession(env, request);
  const { c, busy, rest } = await claimWithin(env, s, "lcv", 20, ({ g }) => [
    env.DB.prepare(
      "SELECT handle, code, expires_at FROM lc_challenges WHERE github_id = ?1",
    ).bind(g),
  ]);
  if (!c) return error("signed-out", 401, "Sign in again to link LeetCode.");
  if (busy) return error("busy", 429, "Too many checks. Try again in an hour.");
  const ch = rest[0]?.results[0] as
    | { handle: string; code: string; expires_at: number }
    | undefined;
  if (!ch || ch.expires_at < Date.now() / 1000)
    return json(
      {
        error: "expired",
        message: "That code expired. Start again for a new one.",
      },
      410,
    );
  let summary: string | null;
  try {
    summary = await leetcodeSummary(env, ch.handle);
  } catch (e) {
    // LeetCode blocks or times out sometimes: the watcher checks queued codes every few minutes
    console.error("leetcode", (e as Error).message);
    await env.DB.prepare(
      "UPDATE lc_challenges SET queued = 1, expires_at = MAX(expires_at, ?2) WHERE github_id = ?1",
    )
      .bind(c.github_id, Math.floor(Date.now() / 1000) + 7200)
      .run();
    return json(
      {
        status: "queued",
        message:
          "We couldn't reach LeetCode just now. Leave the code in your summary and we'll check it again in a few minutes.",
      },
      202,
    );
  }
  if (summary === null)
    return json(
      {
        error: "not-found",
        message: `There's no LeetCode user called ${ch.handle}.`,
      },
      404,
    );
  if (!summary.includes(ch.code))
    return json(
      {
        error: "no-code",
        message:
          "We can't see the code in your LeetCode summary yet. Save it on LeetCode, then check again.",
      },
      409,
    );
  const now = new Date().toISOString();
  try {
    await env.DB.batch([
      env.DB.prepare(
        "UPDATE claims SET leetcode = ?1, leetcode_verified_at = ?2, updated_at = ?2 WHERE github_id = ?3",
      ).bind(ch.handle, now, c.github_id),
      env.DB.prepare("DELETE FROM lc_challenges WHERE github_id = ?1").bind(
        c.github_id,
      ),
    ]);
  } catch (e) {
    if (!/UNIQUE/i.test((e as Error).message)) {
      console.error("leetcode link", (e as Error).message);
      return error("later", 503, "That didn't save. Check again in a minute.");
    }
    return json(
      {
        error: "taken",
        message: "That LeetCode account is already linked to another profile.",
      },
      409,
    );
  }
  return json({
    status: "verified",
    leetcode: ch.handle,
    leetcodeVerifiedAt: now,
  });
};

export const onRequestDelete = async ({ request, env }: Ctx) => {
  if (!sameOrigin(request))
    return error("origin", 403, "Use the button on the site.");
  const c = await currentClaim(env, request);
  if (!c) return error("signed-out", 401, "Sign in again.");
  await env.DB.batch([
    env.DB.prepare(
      "UPDATE claims SET leetcode = NULL, leetcode_verified_at = NULL, updated_at = ?1 WHERE github_id = ?2",
    ).bind(new Date().toISOString(), c.github_id),
    env.DB.prepare("DELETE FROM lc_challenges WHERE github_id = ?1").bind(
      c.github_id,
    ),
  ]);
  return json({ ok: true });
};
