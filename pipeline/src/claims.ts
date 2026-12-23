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
    out.claimed.set(c.github_id, { linkedin: cleanLinkedIn(c.linkedin) });
    if (c.class_of) {
      const y = yearFromClass(c.class_of, now);
      (m.class_of ??= {})[key] = c.class_of;
      if (y) (m.year ??= {})[key] = y;
      else delete m.year?.[key];
    }
    if (c.dept && (DEPARTMENTS as readonly string[]).includes(c.dept)) (m.dept ??= {})[key] = c.dept;
    if (c.leetcode && c.leetcode_verified_at) {
      (m.leetcode ??= {})[key] = c.leetcode.toLowerCase();
      out.leetcode.set(key, c.leetcode.toLowerCase());
    }
  }
  // Joined by connecting GitHub (Adarsh, 23 Dec 2026): on the board without a check first, while the claim stands.
  // `reject_tiu` and the suppress list still win.
  const holds = new Set((file?.claims ?? []).map((c) => c.github_id));
  const joined = joinedRows(file).filter((j) => holds.has(j.github_id)).map((j) => j.github_id);
  if (joined.length) m.joined = joined;
  return out;
}

export const joinedRows = (file: ClaimsFile | null): JoinRow[] => (file?.joins ?? []).filter((j) => j.status === "joined");

/** People who joined, and older requests still waiting, for Adarsh's review list (private). */
export function joinLines(file: ClaimsFile | null): string[] {
  const pending = (file?.joins ?? []).filter((j) => j.status === "pending");
  const joined = joinedRows(file);
  const line = (j: JoinRow) => `- ${j.login}: graduating ${j.class_of ?? "?"}, ${j.dept ?? "no department"} (${j.created_at.slice(0, 10)})`;
  const out = joined.length
    ? ["", "## Joined by connecting GitHub: already on the board. Not at TIU? Add the login to manual.yaml `reject_tiu:`", "", ...joined.map(line)]
    : [];
  if (!pending.length) return out;
  return [
    ...out,
    "",
    "## Asked to be added (claim page): add the login to manual.yaml `confirm_tiu:` to list them",
    "",
    ...pending.map(line),
  ];
}
