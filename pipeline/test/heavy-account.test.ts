import { afterEach, expect, test } from "bun:test";
import { fetchUser } from "../src/sources/github";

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
  followers: { totalCount: 0 }, socialAccounts: { nodes: [] }, repositories: { totalCount: nodes.length, nodes },
  contributionsCollection: { restrictedContributionsCount: 0, contributionCalendar: { totalContributions: 0, weeks: [] } }, organizations: { nodes: [] },
});

/** A GitHub that gives up (502) when one request counts commits in more than `most` repos, or in the repo `huge`. */
function github(total: number, most: number, huge?: string) {
  const sizes: number[] = [];
  globalThis.setTimeout = ((f: () => void) => realTimeout(f, 0)) as typeof setTimeout; // no real waiting between tries
  globalThis.fetch = (async (_url: string, init: RequestInit) => {
    const { query, variables } = JSON.parse(String(init.body)) as { query: string; variables: { ids?: string[] } };
    const counts = query.includes("history(");
    const ids = variables.ids ?? Array.from({ length: total }, (_, i) => `R${i}`);
    if (counts) sizes.push(ids.length);
    if (counts && (ids.length > most || (huge && ids.includes(huge)))) return new Response("<html>502</html>", { status: 502 });
    const n = (id: string) => Number(id.slice(1));
    if (variables.ids) return Response.json({ data: { nodes: ids.map((id) => ({ id, defaultBranchRef: history(n(id) + 1) })) } });
    if (!query.includes("repositories(")) return Response.json({ data: { user: { id: "U1" } } });
    return Response.json({ data: { user: user(ids.map((id) => ({ ...repo(n(id)), ...(counts ? { defaultBranchRef: history(n(id) + 1) } : {}) }))) } });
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

test("one repo GitHub can't count loses only its own number", async () => {
  github(10, 10, "R3");
  // the all-in-one request fails because of R3, and so does its group; the other nine still count
  expect(commits(await fetchUser("heavy"))).toEqual([1, 2, 3, null, 5, 6, 7, 8, 9, 10]);
});
