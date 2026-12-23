import type { Person } from "./types";

type Ranked = { rank: number | null; level: string } | null;

/**
 * Whether search engines should list a profile. A beginner's page with no rank, no LeetCode and no owner says almost
 * nothing yet, and hundreds of near-empty pages count against the rest of a small site. It opens as usual for anyone
 * with the link, and joins search the day they claim it, hold a rank, reach the next level or link their LeetCode.
 */
export function inSearch(
  p: Pick<Person, "claimed"> & { gh: Ranked; lc: Ranked },
): boolean {
  if (p.claimed || p.lc) return true;
  return !!p.gh && (p.gh.rank != null || p.gh.level !== "newcomer");
}
