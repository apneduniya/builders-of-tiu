import type { BoardId, Level, Person } from "./types";

/** What is listed about one person. */
export type IndexPerson = {
  name: string;
  github: string | null;
  leetcode: string | null;
  website: string | null;
  avatar: boolean;
  rank: number | null;
  /** the boards they are on, with their rank; null is resting. Missing in a list made before 28 Dec 2026 */
  boards?: Partial<Record<BoardId, number | null>>;
  claimed: boolean;
  /** the level on their main board; missing in a list made before cheers (ADR 0019) */
  level?: Level | null;
  /** joined from another college: nothing about them says TIU */
  elsewhere?: true;
  privateWeeks: number;
  verifiedWeeks: number;
};

/** What the claim API needs to match a GitHub sign-in to a profile (public data only). */
export function claimIndexOf(people: Person[]) {
  const byNode: Record<string, string> = {};
  const list: Record<string, IndexPerson> = {};
  for (const p of people) {
    if (p.ghId) byNode[p.ghId] = p.id;
    const detail =
      p.gh?.parts.find((x) => x.key === "consistency")?.detail ?? "";
    list[p.id] = {
      name: p.name,
      github: p.github,
      leetcode: p.leetcode,
      website: p.website,
      avatar: p.avatar,
      rank: p.gh?.rank ?? null,
      boards: {
        ...(p.gh && { github: p.gh.rank }),
        ...(p.lc && { leetcode: p.lc.rank }),
      },
      claimed: p.claimed,
      level: (p.gh ?? p.lc)?.level ?? null,
      ...(p.elsewhere && { elsewhere: true }),
      privateWeeks: Number(
        detail.match(/(\d+) more weeks? with only private/)?.[1] ?? 0,
      ),
      verifiedWeeks: Number(
        detail.match(/(\d+) verified private weeks?/)?.[1] ?? 0,
      ),
    };
  }
  return { byNode, people: list };
}
