// Claimed profiles (docs/specs/claim-profile.md). The site's D1 database is exported to
// data/private/claims.json by scripts/claims.sh; this file turns it into the same overrides
// Adarsh writes by hand in manual.yaml, so a claim can never change how anyone is scored.
import { z } from "zod";
import { cleanLinkedIn, DEPARTMENTS, yearFromClass } from "./claims-shared";
import type { Manual } from "./manual";

export { cleanLinkedIn, DEPARTMENTS, finalYearClass, yearFromClass } from "./claims-shared";

export const ClaimRow = z.object({
  github_id: z.string(), // GitHub node id: survives a username change
  person_id: z.string(),
  login: z.string(),
  class_of: z.number().int().nullable(),
  dept: z.string().nullable(),
  linkedin: z.string().nullable(),
  leetcode: z.string().nullable(),
  leetcode_verified_at: z.string().nullable(),
  hidden: z.number().int(),
  claimed_at: z.string(),
  app_installation_id: z.number().int().nullable().optional(), // Tier 2: GitHub App for private work (ADR 0008)
});
export type ClaimRow = z.infer<typeof ClaimRow>;

export const JoinRow = z.object({
  github_id: z.string(),
  login: z.string(),
  class_of: z.number().int().nullable(),
  dept: z.string().nullable(),
  created_at: z.string(),
  status: z.string(),
});
export type JoinRow = z.infer<typeof JoinRow>;

export const ClaimsFile = z.object({ exportedAt: z.string(), claims: z.array(ClaimRow), joins: z.array(JoinRow) });
export type ClaimsFile = z.infer<typeof ClaimsFile>;

export type Applied = {
  manual: Manual;
  suppress: string[];
  /** keyed by GitHub node id */
  claimed: Map<string, { linkedin: string | null }>;
  leetcode: Map<string, string>; // github login (lower) -> verified LeetCode username
};

/**
 * Merge claims into the hand overrides. Claims win over detection (the person said so),
 * hand overrides for TIU membership stay with Adarsh. Keys are matched by GitHub node id through `loginOf`.
 */
export function applyClaims(file: ClaimsFile | null, manual: Manual, suppress: string[], loginOf: Map<string, string>, now = Date.now()): Applied {
  const m: Manual = structuredClone(manual);
  const out: Applied = { manual: m, suppress: [...suppress], claimed: new Map(), leetcode: new Map() };
  for (const c of file?.claims ?? []) {
    const key = (loginOf.get(c.github_id) ?? c.login).toLowerCase();
    if (c.hidden) {
      out.suppress.push(key);
      continue;
    }
    out.claimed.set(c.github_id, { linkedin: cleanLinkedIn(c.linkedin) });
    if (c.class_of) {
      const y = yearFromClass(c.class_of, now);
      (m.status ??= {})[key] = y.status;
      (m.class_of ??= {})[key] = c.class_of;
      if (y.year) (m.year ??= {})[key] = y.year;
      else delete m.year?.[key];
    }
    if (c.dept && (DEPARTMENTS as readonly string[]).includes(c.dept)) (m.dept ??= {})[key] = c.dept;
    if (c.leetcode && c.leetcode_verified_at) {
      (m.leetcode ??= {})[key] = c.leetcode.toLowerCase();
      out.leetcode.set(key, c.leetcode.toLowerCase());
    }
  }
  return out;
}

/** Join requests for Adarsh's review list (private). */
export function joinLines(file: ClaimsFile | null): string[] {
  const pending = (file?.joins ?? []).filter((j) => j.status === "pending");
  if (!pending.length) return [];
  return [
    "",
    "## Asked to be added (claim page): add the login to manual.yaml `confirm_tiu:` to list them",
    "",
    ...pending.map((j) => `- ${j.login}: graduating ${j.class_of ?? "?"}, ${j.dept ?? "no department"} (asked ${j.created_at.slice(0, 10)})`),
  ];
}
