import { describe, expect, test } from "bun:test";
import { buildSnapshot } from "../src/build";
import { applyClaims, type ClaimRow } from "../src/claims";
import { readPins } from "../src/claims-shared";
import type { PersonRaw } from "../src/fetch";
import type { GitHubUser, Repo } from "../src/sources/github";
import { topRepos } from "../src/stats";

const NOW = Date.parse("2026-12-25T00:00:00Z");
const repo = (name: string, stars = 0, o: Partial<Repo> = {}): Repo => ({
  name, isFork: false, isArchived: false, isPrivate: false, stargazerCount: stars, forkCount: 0, createdAt: "2026-01-01T00:00:00Z", pushedAt: "2026-12-01T00:00:00Z",
  homepageUrl: null, diskUsage: 500, description: null, primaryLanguage: { name: "TypeScript" }, languages: { edges: [{ size: 20_000, node: { name: "TypeScript" } }] },
  defaultBranchRef: { target: { history: { totalCount: 20 } } }, ...o,
});
const user = (nodes: Repo[]) =>
  ({
    id: "U_alice", login: "alice", name: "Alice Das", bio: "Techno India University", company: null, location: null, websiteUrl: null, createdAt: "2024-01-01T00:00:00Z",
    followers: { totalCount: 0 }, socialAccounts: { nodes: [] }, organizations: { nodes: [] }, repositories: { totalCount: nodes.length, nodes },
    contributionsCollection: { restrictedContributionsCount: 0, contributionCalendar: { totalContributions: 0, weeks: [] } },
  }) as unknown as GitHubUser;
const names = (r: ReturnType<typeof topRepos>) => r.repos.map((x) => x.name);
const mine = [repo("a", 9), repo("b", 5), repo("c", 3), repo("d", 1), repo("old", 0, { isArchived: true }), repo("fork", 50, { isFork: true }), repo("secret", 60, { isPrivate: true })];

describe("projects on a profile", () => {
  test("without picks: the top three, never a fork or a private repo", () => {
    expect(names(topRepos(user([...mine].reverse()), 3, NOW))).toEqual(["a", "b", "c"]);
  });
  test("picks replace them, in the owner's order", () => {
    const r = topRepos(user(mine), 3, NOW, ["d", "OLD", "a"]);
    expect(names(r)).toEqual(["d", "old", "a"]);
    expect(r.pinned).toBe(true);
  });
  test("a fork, a private or a deleted pick is left out; with none left the site chooses", () => {
    expect(names(topRepos(user(mine), 3, NOW, ["secret", "fork", "gone", "b"]))).toEqual(["b"]);
    const r = topRepos(user(mine), 3, NOW, ["secret", "gone"]);
    expect(names(r)).toEqual(["a", "b", "c"]);
    expect(r.pinned).toBe(false);
  });
  test("a pick beyond the 100 fetched repos comes from the extra ones, if public", () => {
    expect(names(topRepos(user(mine), 3, NOW, ["far", "hidden"], [repo("far"), repo("hidden", 0, { isPrivate: true })]))).toEqual(["far"]);
  });
});

describe("from the claim to the snapshot", () => {
  const claim = (pins: string | null) => ({ github_id: "U_alice", person_id: "alice", login: "alice", class_of: null, dept: null, linkedin: null, leetcode: null, leetcode_verified_at: null, hidden: 0, claimed_at: "2026-12-18T10:00:00Z", pins }) as ClaimRow;
  const build = (pins: string | null, repos = mine) => {
    const person: PersonRaw = { key: "alice", sources: [], leetcode: [], github: { user: user(repos), prs: [], prTotal: 0, readmeLinks: { leetcode: [], linkedin: [] }, fetchedAt: "" } };
    const a = applyClaims({ exportedAt: "", claims: [claim(pins)], joins: [] }, {}, [], new Map([["U_alice", "alice"]]), NOW);
    return buildSnapshot([person], a.manual, a.suppress, NOW, [], new Set(), a.claimed).snapshot.people[0]!.gh!;
  };
  test("picks change what is shown, not the score", () => {
    const auto = build(null);
    const picked = build('["d","b"]');
    expect(picked.repos.map((r) => r.name)).toEqual(["d", "b"]);
    expect([auto.pinned, picked.pinned]).toEqual([undefined, true]);
    expect(picked.score).toBe(auto.score);
    expect(picked.parts).toEqual(auto.parts);
  });
  test("an email address in a picked repo's description is dropped and doesn't stop the build", () => {
    const r = build('["mail"]', [repo("mail", 0, { description: "write to me@example.com" })]).repos[0]!;
    expect([r.name, r.description]).toEqual(["mail", null]);
  });
  test("unreadable picks are no picks", () => {
    for (const bad of [null, undefined, "", "{", '{"a":1}', '["../x"]']) expect(readPins(bad)).toEqual([]);
  });
});
