// Settings shape and validation for /api/me (kept apart so tests can import them).
import { cleanLinkedIn, DEPARTMENTS } from "../../pipeline/src/claims-shared";
import type { ClaimRow } from "./core";

export const view = (
  c: ClaimRow,
  challenge: {
    handle: string;
    code: string;
    expires_at: number;
    queued: number;
  } | null,
) => ({
  personId: c.person_id,
  login: c.login,
  claimedAt: c.claimed_at,
  classOf: c.class_of,
  dept: c.dept,
  linkedin: c.linkedin,
  leetcode: c.leetcode_verified_at ? c.leetcode : null,
  leetcodeVerifiedAt: c.leetcode_verified_at,
  hidden: !!c.hidden,
  privateVerifiedAt: c.app_installation_id ? c.app_installed_at : null,
  challenge:
    challenge && challenge.expires_at > Date.now() / 1000
      ? {
          handle: challenge.handle,
          code: challenge.code,
          expiresAt: challenge.expires_at,
          queued: !!challenge.queued,
        }
      : null,
});

export type Patch = {
  classOf?: number | null;
  dept?: string | null;
  linkedin?: string | null;
  hidden?: boolean;
};

export function validatePatch(
  p: unknown,
  year = new Date().getUTCFullYear(),
): { ok: true; value: Patch } | { ok: false; field: string; message: string } {
  if (!p || typeof p !== "object" || Array.isArray(p))
    return { ok: false, field: "body", message: "Send the settings as JSON." };
  const o = p as Record<string, unknown>;
  const out: Patch = {};
  for (const k of Object.keys(o))
    if (!["classOf", "dept", "linkedin", "hidden"].includes(k))
      return { ok: false, field: k, message: "Unknown setting." };
  if ("classOf" in o) {
    const v = o.classOf;
    if (
      v !== null &&
      (typeof v !== "number" ||
        !Number.isInteger(v) ||
        v < 2010 ||
        v > year + 6)
    )
      return {
        ok: false,
        field: "classOf",
        message: "Pick a graduating year from the list.",
      };
    out.classOf = v as number | null;
  }
  if ("dept" in o) {
    const v = o.dept;
    if (
      v !== null &&
      (typeof v !== "string" || !(DEPARTMENTS as readonly string[]).includes(v))
    )
      return {
        ok: false,
        field: "dept",
        message: "Pick a department from the list.",
      };
    out.dept = v as string | null;
  }
  if ("linkedin" in o) {
    const v = o.linkedin;
    if (v === null || v === "") out.linkedin = null;
    else {
      const clean = typeof v === "string" ? cleanLinkedIn(v) : null;
      if (!clean)
        return {
          ok: false,
          field: "linkedin",
          message: "Use your profile link, like linkedin.com/in/your-name.",
        };
      out.linkedin = clean;
    }
  }
  if ("hidden" in o) {
    if (typeof o.hidden !== "boolean")
      return { ok: false, field: "hidden", message: "Turn it on or off." };
    out.hidden = o.hidden;
  }
  return { ok: true, value: out };
}
