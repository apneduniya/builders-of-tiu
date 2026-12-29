// Settings shape and validation for /api/me (kept apart so tests can import them).
import {
  cleanLinkedIn,
  cleanPins,
  DEPARTMENTS,
  MAX_PINS,
  type PinCard,
  readPins,
} from "../../pipeline/src/claims-shared";
import { piiIn } from "../../pipeline/src/pii";
import { siteLink } from "../../pipeline/src/submitted";
import type { ClaimRow } from "./core";
import type { OwnRepo } from "./upstream";

const parsed = (s: string | null): unknown => {
  try {
    return s ? JSON.parse(s) : null;
  } catch {
    return null;
  }
};

export const view = (
  c: ClaimRow,
  challenge: {
    handle: string;
    code: string;
    expires_at: number;
    queued: number;
  } | null,
  /** the instant-join service's row; null while it hasn't got to them */
  instant: { data: string | null } | null = null,
  /** where their page is now (core.ts pageOf) */
  page = c.person_id,
) => ({
  personId: page,
  login: c.login,
  number: c.number,
  claimedAt: c.claimed_at,
  classOf: c.class_of,
  dept: c.dept,
  linkedin: c.linkedin,
  pins: readPins(c.pins),
  leetcode: c.leetcode_verified_at ? c.leetcode : null,
  leetcodeVerifiedAt: c.leetcode_verified_at,
  privateVerifiedAt: c.app_installation_id ? c.app_installed_at : null,
  instant: instant ? parsed(instant.data) : "waiting",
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
  /** repo names as JSON, or null for the site's own choice */
  pins?: string | null;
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
    if (!["classOf", "dept", "linkedin", "pins"].includes(k))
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
  if ("pins" in o) {
    const pins = o.pins === null ? [] : cleanPins(o.pins);
    if (!pins)
      return {
        ok: false,
        field: "pins",
        message: `Pick up to ${MAX_PINS} of your own repos.`,
      };
    out.pins = pins.length ? JSON.stringify(pins) : null;
  }
  return { ok: true, value: out };
}

/** The picked repos' cards. An email address or a phone number in someone's own words is left out, as in a release. */
export function pinCards(pins: string[], repos: OwnRepo[]): PinCard[] {
  const by = new Map(repos.map((r) => [r.name.toLowerCase(), r]));
  const safe = (s: string | null) => (s && !piiIn(s) ? s : null);
  return pins.flatMap((n) => {
    const r = by.get(n.toLowerCase());
    return r
      ? [
          {
            name: r.name,
            description: safe(r.description),
            stars: r.stars,
            lang: r.lang,
            homepage: safe(siteLink(r.homepage)),
          },
        ]
      : [];
  });
}

/** Which pages show what changed: projects are only on their own page, the rest is on the boards and lists too. */
export const pagesFor = (p: Patch, id: string) =>
  Object.keys(p).some((k) => k !== "pins")
    ? [`owner:${id}`, "release"]
    : [`owner:${id}`];
