import { describe, expect, test } from "bun:test";
import { type Edit, withEdits } from "./edits";
import type { Person, Repo } from "./types";

const repo = (name: string, stars = 1): Repo => ({
  name,
  counts: true,
  note: "Counts toward the score",
  description: `about ${name}`,
  stars,
  lang: "Go",
  homepage: null,
  commits: 9,
});
const alice = {
  id: "alice",
  ghId: "U_alice",
  claimed: true,
  year: "2nd",
  dept: "IT",
  linkedin: "https://www.linkedin.com/in/old",
  gh: { score: 50, rank: 3, repos: [repo("a"), repo("b")] },
} as unknown as Person;
const edit = (e: Partial<Edit> = {}): Edit => ({
  github_id: "U_alice",
  class_of: null,
  dept: null,
  linkedin: null,
  pins: null,
  pin_cards: null,
  ...e,
});
const NOW = Date.parse("2026-12-25");
const after = (e: Partial<Edit>) => withEdits([alice], [edit(e)], NOW)[0]!;

describe("what an owner changed since the release", () => {
  test("year, department and LinkedIn", () => {
    const p = after({
      class_of: 2027,
      dept: "CSE",
      linkedin: "linkedin.com/in/alice-x",
    });
    expect([p.year, p.dept, p.linkedin]).toEqual([
      "4th",
      "CSE",
      "https://www.linkedin.com/in/alice-x",
    ]);
  });
  test("picks, in their order, from the release or from their card", () => {
    const p = after({
      pins: '["new","B"]',
      pin_cards: JSON.stringify([
        { name: "new", description: "fresh", stars: 4, lang: "Rust" },
        { name: "b", description: "older words", stars: 1, lang: "Go" },
      ]),
    });
    expect(p.gh!.repos.map((r) => [r.name, r.description])).toEqual([
      ["new", "fresh"],
      ["b", "about b"],
    ]);
    expect(p.gh!.pinned).toBe(true);
  });
  test("a pick nobody can describe yet is left out, and none leaves the page as it was", () => {
    expect(after({ pins: '["ghost","a"]' }).gh!.repos).toHaveLength(1);
    expect(after({ pins: '["ghost"]' }).gh!.repos).toHaveLength(2);
  });
  test("never a score or a rank", () => {
    const p = after({ dept: "CSE", pins: '["a"]' });
    expect([p.gh!.score, p.gh!.rank]).toEqual([50, 3]);
  });
  test("they stay with the GitHub account when its username changes hands", () => {
    const moved = { ...alice, id: "alice-new" } as Person;
    const taker = { ...alice, ghId: "U_other", claimed: false } as Person;
    const [a, b] = withEdits([moved, taker], [edit({ dept: "CSE" })], NOW);
    expect([a!.claimed, a!.dept]).toEqual([true, "CSE"]);
    expect([b!.claimed, b!.dept]).toEqual([false, "IT"]);
  });
  test("claiming and unclaiming", () => {
    const bob = {
      ...alice,
      id: "bob",
      ghId: "U_bob",
      claimed: false,
    } as Person;
    const [a, b] = withEdits([alice, bob], [edit({ github_id: "U_bob" })], NOW);
    expect([a!.claimed, b!.claimed]).toEqual([false, true]);
  });
  test("anything unreadable changes nothing", () => {
    const p = after({
      dept: "Astrology",
      linkedin: "evil.com",
      pins: "{",
      pin_cards: "[1]",
    });
    expect(p).toMatchObject({
      year: alice.year,
      dept: alice.dept,
      linkedin: alice.linkedin,
    });
    expect(p.gh!.repos).toHaveLength(2);
  });
});
