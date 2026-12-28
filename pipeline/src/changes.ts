// Who did something since we last asked? Two questions that cover everyone for next to nothing (ADR 0015): GitHub answers
// for 50 people per query (17 points of our 5,000 an hour for all of them), LeetCode for 50 per request.
import type { PersonRaw } from "./fetch";
import { pool } from "./lib/pool";
import { gql } from "./sources/github";
import { turn, UA as LEETCODE_UA } from "./sources/leetcode";

const AT_A_TIME = 50;
const chunks = <T>(xs: T[], n = AT_A_TIME) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, (i + 1) * n));

/** What we keep in mind about someone between two looks. */
export type Known = { key: string; id: string | null; fetchedAt: string | null; /** when everything was last asked for */ fullAt?: string | null; leetcode: { username: string; total: number }[] };

const solved = (d: { user: { submitStatsGlobal: { acSubmissionNum: { difficulty: string; count: number }[] } } } | null) =>
  d?.user.submitStatsGlobal.acSubmissionNum.find((x) => x.difficulty === "All")?.count ?? 0;

export const known = (people: PersonRaw[]): Known[] =>
  people.map((p) => ({
    key: p.key,
    id: p.github?.user.id ?? null,
    fetchedAt: p.github?.fetchedAt ?? p.leetcode[0]?.fetchedAt ?? null,
    fullAt: p.github?.fullAt ?? null,
    // a guessed account that turned out to be someone else's isn't worth asking about
    leetcode: p.leetcode.filter((l) => l.data && l.foundIn !== "guess").map((l) => ({ username: l.username, total: solved(l.data) })),
  }));

type Look = {
  id: string;
  pullRequests: { totalCount: number };
  top: { nodes: { stargazerCount: number }[] };
  repositories: { totalCount: number; nodes: { pushedAt: string | null }[] };
};
const LOOK = `query($ids:[ID!]!){ nodes(ids:$ids){ ... on User { id
  pullRequests(states:MERGED){totalCount}
  top:repositories(first:3,ownerAffiliations:OWNER,privacy:PUBLIC,orderBy:{field:STARGAZERS,direction:DESC}){nodes{stargazerCount}}
  repositories(first:1,ownerAffiliations:OWNER,privacy:PUBLIC,orderBy:{field:PUSHED_AT,direction:DESC}){totalCount nodes{pushedAt}} } } }`;

export type Mark = { pushed: string; mark: string };
export const markOf = (n: Look): Mark => {
  const pushed = n.repositories.nodes[0]?.pushedAt ?? "";
  return { pushed, mark: [pushed, n.pullRequests.totalCount, n.repositories.totalCount, ...n.top.nodes.map((r) => r.stargazerCount)].join(" ") };
};

/** Everyone's latest push, merged PRs, repos and top stars, by GitHub id. People in a query that failed are left out. */
export async function lookAtGitHub(ids: string[]): Promise<Map<string, Mark>> {
  const out = new Map<string, Mark>();
  await pool(chunks(ids), 3, async (some) => {
    const d = await gql<{ nodes: (Look | null)[] }>(LOOK, { ids: some }, 2).catch((e) => {
      console.error(`look: ${(e as Error).message}`);
      return null;
    });
    for (const n of d?.nodes ?? []) if (n?.repositories && n.pullRequests && n.top) out.set(n.id, markOf(n));
  });
  return out;
}

/** Whose GitHub is different from the last look. Someone seen for the first time counts if they pushed since we fetched them. */
export function movedOnGitHub(people: Known[], now: Map<string, Mark>, before: Record<string, string>): string[] {
  return people.flatMap((p) => {
    const m = p.id && now.get(p.id);
    if (!m) return [];
    const was = before[p.id!];
    const moved = was === undefined ? !!m.pushed && (!p.fetchedAt || Date.parse(m.pushed) > Date.parse(p.fetchedAt)) : was !== m.mark;
    return moved ? [p.key] : [];
  });
}

/** Solved counts for these LeetCode accounts (lower case). Throws when LeetCode doesn't answer. */
export async function lookAtLeetCode(names: string[]): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  for (const some of chunks(names)) {
    await turn();
    const q = `query(${some.map((_, i) => `$u${i}:String!`).join(",")}){${some.map((_, i) => `u${i}:matchedUser(username:$u${i}){submitStatsGlobal{acSubmissionNum{difficulty count}}}`).join(" ")}}`;
    const res = await fetch("https://leetcode.com/graphql", {
      method: "POST",
      headers: { "Content-Type": "application/json", "User-Agent": LEETCODE_UA, Referer: "https://leetcode.com" },
      body: JSON.stringify({ query: q, variables: Object.fromEntries(some.map((u, i) => [`u${i}`, u])) }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) throw new Error(`LeetCode ${res.status}`);
    const { data } = (await res.json()) as { data?: Record<string, Parameters<typeof solved>[0] extends { user: infer U } | null ? U | null : never> };
    some.forEach((u, i) => {
      const user = data?.[`u${i}`];
      if (user) out.set(u.toLowerCase(), solved({ user }));
    });
  }
  return out;
}

export const movedOnLeetCode = (people: Known[], now: Map<string, number>): string[] =>
  people.filter((p) => p.leetcode.some((l) => (now.get(l.username.toLowerCase()) ?? l.total) !== l.total)).map((p) => p.key);

/** Those we haven't asked about in full for the longest: names, photos, bios and links change without a push. */
export const longestAgo = (people: Known[], n: number, olderThan: number, now = Date.now()): string[] => {
  // someone who pushes every hour is fetched every hour, but not in full
  const full = (p: Known) => Date.parse(p.fullAt ?? p.fetchedAt ?? "1970-01-01");
  return people
    .filter((p) => p.id && now - full(p) > olderThan)
    .sort((a, b) => full(a) - full(b))
    .slice(0, n)
    .map((p) => p.key);
};
