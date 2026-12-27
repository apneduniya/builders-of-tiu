import type { Level, Person } from "./types";

/** What the claim API needs to match a GitHub sign-in to a profile (public data only). */
export function claimIndexOf(people: Person[]) {
  const byNode: Record<string, string> = {};
  const list: Record<
    string,
    {
      name: string;
      github: string | null;
      leetcode: string | null;
      website: string | null;
      avatar: boolean;
      rank: number | null;
      claimed: boolean;
      level: Level | null;
      privateWeeks: number;
      verifiedWeeks: number;
    }
  > = {};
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
      claimed: p.claimed,
      level: (p.gh ?? p.lc)?.level ?? null,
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
