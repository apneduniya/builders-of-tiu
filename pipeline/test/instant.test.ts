import { expect, test } from "bun:test";
import type { ClaimRow, JoinRow } from "../src/claims";
import type { PersonRaw } from "../src/fetch";
import { instantOf, place, refused } from "../src/instant";
import type { GitHubUser } from "../src/sources/github";

const ago = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
const user = (login: string, createdAt = "2020-01-01T00:00:00Z") =>
  ({
    id: `U_${login}`, login, name: `${login} Person`, bio: null, company: null, location: null, websiteUrl: null, createdAt,
    followers: { totalCount: 0 }, socialAccounts: { nodes: [] }, repositories: { totalCount: 0, nodes: [] },
    contributionsCollection: { restrictedContributionsCount: 0, contributionCalendar: { totalContributions: 3, weeks: [1, 8, 15].map((d) => ({ contributionDays: [{ contributionCount: 1, date: ago(d) }] })) } }, organizations: { nodes: [] },
  }) as unknown as GitHubUser;
const raw = (login: string): PersonRaw => ({ key: login, sources: ["joined"], leetcode: [], github: { user: user(login), prs: [], prTotal: 0, readmeLinks: { leetcode: [], linkedin: [] }, fetchedAt: "2026-12-24T10:00:00Z" } });
const claim: ClaimRow = { github_id: "U_new", person_id: "new", login: "new", class_of: 2028, dept: "IT", linkedin: null, leetcode: null, leetcode_verified_at: null, hidden: 0, claimed_at: "2026-12-24T10:00:00Z" };
const join: JoinRow = { github_id: "U_new", login: "new", class_of: 2028, dept: "IT", created_at: "2026-12-24T10:00:00Z", status: "joined" };

test("someone who just joined is placed by the board's own code, before any publish", () => {
  const stranger = raw("stranger");
  stranger.github!.user = user("stranger", "2019-01-01T00:00:00Z"); // the same score, and the older account goes first
  const r = place(raw("new"), claim, join, { people: [stranger], claims: null, manual: { confirm_tiu: ["stranger"] }, suppress: [] });
  expect(r?.person.name).toBe("new Person");
  expect(r?.person.claimed).toBe(true);
  const i = instantOf(r!.person, r!.of, null)!;
  expect([i.rank, i.of]).toEqual([2, 2]);
  // only what the board shows: no email, ids or anything typed while joining
  expect(Object.keys(i).sort()).toEqual(["activity", "bq", "dept", "level", "linkedin", "name", "of", "parts", "photo", "projects", "prs", "rank", "score", "website", "why", "year"]);
});

test("someone taken off the board isn't put back by joining again", () => {
  expect(place(raw("new"), claim, join, { people: [], claims: null, manual: {}, suppress: ["new"] })).toBeNull();
});

test("a no from Adarsh is found however the login is written", () => {
  expect(refused("New-Person", { reject_tiu: ["new-person"] }, [])).toBe(true);
  expect(refused("new-person", {}, ["New-Person"])).toBe(true);
  expect(refused("someone", { reject_tiu: ["new-person"] }, [])).toBe(false);
});
