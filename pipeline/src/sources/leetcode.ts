// LeetCode has no official API. This uses the public GraphQL endpoint the site itself uses,
// throttled to one request every 2 s and cached by the caller. If it starts failing, the board runs GitHub-only.
import { z } from "zod";

export const UA = "Mozilla/5.0 (compatible; tiu-leaderboard; +https://boogles.dev)";
let next = 0;

/** Waits for this caller's turn. The turn is taken before waiting, so callers side by side still go 2 s apart. */
export async function turn(gap = 2_000) {
  const at = Math.max(Date.now(), next);
  next = at + gap;
  if (at > Date.now()) await Bun.sleep(at - Date.now());
}

export const LeetCodeUser = z.object({
  username: z.string(),
  profile: z.object({
    realName: z.string().nullable(),
    school: z.string().nullable(),
    countryName: z.string().nullable(),
    ranking: z.number().nullable(),
    userAvatar: z.string().nullable().optional(),
  }),
  githubUrl: z.string().nullable(),
  linkedinUrl: z.string().nullable(),
  submitStatsGlobal: z.object({ acSubmissionNum: z.array(z.object({ difficulty: z.string(), count: z.number() })) }),
});

export const LeetCodeContest = z
  .object({ rating: z.number(), attendedContestsCount: z.number(), topPercentage: z.number().nullable() })
  .nullable();

export type LeetCodeData = {
  user: z.infer<typeof LeetCodeUser>;
  contest: z.infer<typeof LeetCodeContest>;
  recentAcTimestamps: number[];
};

const Q = `query($u:String!){
  matchedUser(username:$u){ username profile{realName school countryName ranking userAvatar} githubUrl linkedinUrl
    submitStatsGlobal{acSubmissionNum{difficulty count}} }
  userContestRanking(username:$u){ rating attendedContestsCount topPercentage }
  recentAcSubmissionList(username:$u, limit:20){ timestamp }
}`;

export async function fetchLeetCode(username: string): Promise<LeetCodeData | null> {
  await turn();
  const res = await fetch("https://leetcode.com/graphql", {
    method: "POST",
    headers: { "Content-Type": "application/json", "User-Agent": UA, Referer: "https://leetcode.com" },
    body: JSON.stringify({ query: Q, variables: { u: username } }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`LeetCode ${res.status}`);
  const body = (await res.json()) as { data?: Record<string, unknown> | null };
  if (!body.data) throw new Error("LeetCode: bad response"); // an error, which doesn't say there is no such user
  if (!body.data.matchedUser) return null;
  return {
    user: LeetCodeUser.parse(body.data.matchedUser),
    contest: LeetCodeContest.parse(body.data.userContestRanking ?? null),
    recentAcTimestamps: ((body.data.recentAcSubmissionList as { timestamp: string }[] | null) ?? []).map((s) =>
      Number(s.timestamp),
    ),
  };
}

/** The profile summary ("About me"), for the claim check; null when the user doesn't exist. */
export async function fetchLeetCodeSummary(username: string): Promise<string | null> {
  await turn();
  const res = await fetch("https://leetcode.com/graphql", {
    method: "POST",
    headers: { "Content-Type": "application/json", "User-Agent": UA, Referer: "https://leetcode.com" },
    body: JSON.stringify({ query: "query($u:String!){matchedUser(username:$u){profile{aboutMe}}}", variables: { u: username } }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`LeetCode ${res.status}`);
  const body = (await res.json()) as { data?: { matchedUser: { profile: { aboutMe: string | null } } | null } };
  if (!body.data) throw new Error("LeetCode: bad response");
  return body.data.matchedUser ? (body.data.matchedUser.profile.aboutMe ?? "") : null;
}
