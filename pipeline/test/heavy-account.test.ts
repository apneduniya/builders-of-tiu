import { afterEach, expect, test } from "bun:test";
import { fetchActivity, fetchMergedOutsidePRs, fetchUser, openUser } from "../src/sources/github";

process.env.GITHUB_TOKEN ??= "test";
const realFetch = globalThis.fetch;
const realTimeout = globalThis.setTimeout;
afterEach(() => {
  globalThis.fetch = realFetch;
  globalThis.setTimeout = realTimeout;
});

const repo = (i: number) => ({
  id: `R${i}`, name: `repo-${i}`, isFork: false, isPrivate: false, isArchived: false, isTemplate: false, stargazerCount: 0, forkCount: 0,
  createdAt: "2026-01-01T00:00:00Z", pushedAt: null, homepageUrl: null, diskUsage: 1, description: null, primaryLanguage: null, languages: { edges: [] },
});
const history = (n: number) => ({ target: { history: { totalCount: n, nodes: [{ committedDate: "2026-12-01T00:00:00Z" }] } } });
const user = (nodes: unknown[]) => ({
  id: "U1", login: "heavy", name: null, bio: null, company: null, location: null, websiteUrl: null, createdAt: "2020-01-01T00:00:00Z",
  followers: { totalCount: 0 }, socialAccounts: { nodes: [] }, repositories: { totalCount: nodes.length, pageInfo: { hasNextPage: false, endCursor: null }, nodes },
  contributionsCollection: { restrictedContributionsCount: 0, contributionCalendar: { totalContributions: 0, weeks: [] } }, organizations: { nodes: [] },
});

/** A GitHub that gives up (502) when one request counts commits in more than `most` repos, or in the repo `huge`. */
function github(total: number, most: number, huge?: string) {
  const sizes: number[] = [];
  globalThis.setTimeout = ((f: () => void) => realTimeout(f, 0)) as typeof setTimeout; // no real waiting between tries
  globalThis.fetch = (async (_url: string, init: RequestInit) => {
    const { query, variables } = JSON.parse(String(init.body)) as { query: string; variables: { ids?: string[]; after?: string } };
    const counts = query.includes("history(");
    // like GitHub, never more than 100 repos in one list
    const from = Number(variables.after ?? 0);
    const ids = variables.ids ?? Array.from({ length: Math.min(100, total - from) }, (_, i) => `R${from + i}`);
    if (counts) sizes.push(ids.length);
    if (counts && (ids.length > most || (huge && ids.includes(huge)))) return new Response("<html>502</html>", { status: 502 });
    const n = (id: string) => Number(id.slice(1));
    if (variables.ids) return Response.json({ data: { nodes: ids.map((id) => ({ id, defaultBranchRef: history(n(id) + 1) })) } });
    if (!query.includes("nodes{")) return Response.json({ data: { user: { id: "U1", repositories: { totalCount: total } } } });
    if (query.includes("repositories(") && !query.includes("privacy:PUBLIC")) throw new Error("asked for private repos too");
    const u = user(ids.map((id) => ({ ...repo(n(id)), ...(counts ? { defaultBranchRef: history(n(id) + 1) } : {}) })));
    const end = from + ids.length;
    return Response.json({ data: { user: { ...u, repositories: { ...u.repositories, totalCount: total, pageInfo: { hasNextPage: end < total, endCursor: String(end) } } } } });
  }) as unknown as typeof fetch;
  return sizes;
}
const commits = (u: Awaited<ReturnType<typeof fetchUser>>) => u.repositories.nodes.map((r) => r.defaultBranchRef?.target?.history?.totalCount ?? null);

test("an ordinary account takes one request for everything", async () => {
  const sizes = github(12, 100);
  expect(commits(await fetchUser("heavy"))).toEqual(Array.from({ length: 12 }, (_, i) => i + 1));
  expect(sizes).toEqual([12]);
});

test("an account too heavy for one request keeps every repo and every commit count", async () => {
  github(29, 10);
  expect(commits(await fetchUser("heavy"))).toEqual(Array.from({ length: 29 }, (_, i) => i + 1));
});

test("an account with many repos is never asked about in one go", async () => {
  const sizes = github(97, 10);
  expect(commits(await fetchUser("heavy"))).toEqual(Array.from({ length: 97 }, (_, i) => i + 1));
  expect(sizes).toEqual([...Array(12).fill(8), 1]);
});

test("repos past the first 100 count too", async () => {
  github(230, 10);
  const u = await fetchUser("heavy");
  expect(new Set(u.repositories.nodes.map((r) => r.name)).size).toBe(230);
  expect(commits(u)).toEqual(Array.from({ length: 230 }, (_, i) => i + 1));
});

test("merged PRs are asked for in public repos only", async () => {
  const asked: string[] = [];
  globalThis.fetch = (async (_url: string, init: RequestInit) => {
    asked.push(JSON.parse(String(init.body)).variables.q);
    return Response.json({ data: { search: { issueCount: 0, pageInfo: { hasNextPage: false, endCursor: null }, nodes: [] } } });
  }) as unknown as typeof fetch;
  await fetchMergedOutsidePRs("heavy");
  expect(asked).toHaveLength(1);
  expect(asked[0]!.split(" ")).toContain("is:public");
});

test("its repos are there before its commits are counted", async () => {
  github(97, 10);
  const { user: listed, counted } = await openUser("heavy");
  expect(listed.repositories.nodes).toHaveLength(97);
  expect(commits(listed).every((n) => n === null)).toBe(true);
  expect(commits(await counted)).toEqual(Array.from({ length: 97 }, (_, i) => i + 1));
});

test("one repo GitHub can't count loses only its own number", async () => {
  github(10, 10, "R3");
  // the all-in-one request fails because of R3, and so does its group; the other nine still count
  expect(commits(await fetchUser("heavy"))).toEqual([1, 2, 3, null, 5, 6, 7, 8, 9, 10]);
});

test("one repo too big for GitHub to search doesn't cost the activity in the others", async () => {
  globalThis.setTimeout = ((f: () => void) => realTimeout(f, 0)) as typeof setTimeout;
  const day = "2026-12-01T10:00:00Z";
  const by = (name: string) => ({ repository: { name, owner: { login: "someone" }, isPrivate: false, isFork: false, createdAt: "2026-01-01T00:00:00Z" }, contributions: { nodes: [{ occurredAt: day }] } });
  const commit = { authoredDate: day, committedDate: day, additions: 40, deletions: 3, message: "Add the parser", committer: { user: { login: "heavy" } } };
  globalThis.fetch = (async (_url: string, init: RequestInit) => {
    const { query, variables } = JSON.parse(String(init.body)) as { query: string; variables: Record<string, string> };
    if (query.includes("contributionsCollection"))
      return Response.json({ data: { user: { contributionsCollection: {
        commitContributionsByRepository: ["a", "linux", "b"].map(by),
        pullRequestContributions: { nodes: [] }, issueContributions: { nodes: [] }, pullRequestReviewContributions: { nodes: [] },
      } } } });
    const names = Object.entries(variables).filter(([k]) => /^n\d/.test(k)).map(([, v]) => v);
    if (names.includes("linux")) return new Response("<html>502</html>", { status: 502 });
    return Response.json({ data: Object.fromEntries(names.map((_, i) => [`r${i}`, { defaultBranchRef: { target: { history: { nodes: [commit] } } } }])) });
  }) as unknown as typeof fetch;
  const a = await fetchActivity(user([]) as unknown as Parameters<typeof fetchActivity>[0], Date.parse("2026-12-24T00:00:00Z"));
  expect(a.repos.map((r) => [r.repo, r.days.length])).toEqual([["someone/a", 1], ["someone/linux", 0], ["someone/b", 1]]);
});
