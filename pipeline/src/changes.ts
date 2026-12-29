// Who did something since we last asked? Two questions that cover everyone for next to nothing (ADR 0015): GitHub answers
// for 50 people per query (17 points of our 5,000 an hour for all of them), LeetCode for 50 per request.
import { notTheirs } from "./build";
import type { PersonRaw } from "./fetch";
import { pool } from "./lib/pool";
import type { Asked, Pace } from "./pace";
import { gql } from "./sources/github";
import { turn, UA as LEETCODE_UA } from "./sources/leetcode";

export const AT_A_TIME = 50;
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
    leetcode: p.leetcode.filter((l) => l.data && !notTheirs(p, l)).map((l) => ({ username: l.username, total: solved(l.data) })),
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

/**
 * Whom to ask GitHub about now, when everyone's turn has to come within `looks` looks: the `AT_A_TIME` who pushed last, who are
 * most likely to push again, and of the rest those asked about longest ago. In whole questions, since a full one takes no longer.
 * `asked` is when each was last asked about. It is written here, whatever comes back: people in a question that fails every time
 * must not take the turns of others.
 */
export function whoseTurn(ids: string[], marks: Record<string, string>, asked: Map<string, number>, looks: number, now = Date.now()): string[] {
  const mark = (id: string) => marks[id] ?? ""; // it starts with when they pushed (markOf)
  const byPush = [...new Set(ids)].sort((a, b) => (mark(a) < mark(b) ? 1 : mark(a) > mark(b) ? -1 : 0));
  const rest = byPush.slice(AT_A_TIME).sort((a, b) => (asked.get(a) ?? 0) - (asked.get(b) ?? 0));
  const some = [...rest.slice(0, Math.ceil(rest.length / looks / AT_A_TIME) * AT_A_TIME), ...byPush.slice(0, AT_A_TIME)];
  for (const id of some) asked.set(id, now);
  return some;
}

/** One question. Null when GitHub gave no answer. */
async function ask(some: string[], tries: number, note?: (q: Asked) => void): Promise<Map<string, Mark> | null> {
  const t = Date.now();
  let refused = false;
  const d = await gql<{ nodes: (Look | null)[] }>(LOOK, { ids: some }, tries, () => (refused = true)).catch((e) => {
    console.error(`look: ${(e as Error).message}`);
    return null;
  });
  note?.({ ms: Date.now() - t, ok: !!d, refused });
  return d && new Map((d.nodes ?? []).flatMap((n) => (n?.repositories && n.pullRequests && n.top ? [[n.id, markOf(n)] as const] : [])));
}

/** Everyone's latest push, merged PRs, repos and top stars, by GitHub id. People in a query that failed are left out. */
export async function lookAtGitHub(ids: string[], note?: (q: Asked) => void): Promise<Map<string, Mark>> {
  const out = new Map<string, Mark>();
  await pool(chunks(ids), 3, async (some) => {
    for (const [id, m] of (await ask(some, 2, note)) ?? []) out.set(id, m);
  });
  return out;
}

/**
 * The same for a small look: one question at a time, `every` ms from the start of one to the next, so GitHub never gets a burst
 * (it allows 60 s of its own work a minute, and one question is about 5 of them). Each 50 people are handed over as GitHub
 * answers. A question that fails is asked again in two halves, so one account GitHub chokes on doesn't keep 49 others waiting.
 * When GitHub refuses or has trouble, nothing more is asked: the rest have their turn in the next look.
 */
export async function lookInParts(ids: string[], seen: (some: Map<string, Mark>) => void, pace: Pace, every: number): Promise<void> {
  const part = async (some: string[], again: boolean): Promise<void> => {
    if (!pace.small) return;
    const t = Date.now();
    const got = await ask(some, 1, (q) => pace.note(q));
    if (got) seen(got);
    if (!pace.small) return;
    await new Promise((go) => setTimeout(go, Math.max(0, t + every - Date.now())));
    if (!got && again) for (const half of chunks(some, AT_A_TIME / 2)) await part(half, false);
  };
  for (const some of chunks(ids)) await part(some, true);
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

/** Those we haven't asked about in full for the longest: names, photos, bios and links change without a push,
 *  and a contest rating without a solved problem. */
export const longestAgo = (people: Known[], n: number, olderThan: number, now = Date.now()): string[] => {
  // someone who pushes every hour is fetched every hour, but not in full
  const full = (p: Known) => Date.parse(p.fullAt ?? p.fetchedAt ?? "1970-01-01");
  return people
    .filter((p) => (p.id || p.key.startsWith("lc:")) && now - full(p) > olderThan)
    .sort((a, b) => full(a) - full(b))
    .slice(0, n)
    .map((p) => p.key);
};
