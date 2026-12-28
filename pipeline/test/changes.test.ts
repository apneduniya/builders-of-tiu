import { describe, expect, test } from "bun:test";
import { type Known, longestAgo, markOf, movedOnGitHub, movedOnLeetCode } from "../src/changes";

const look = (pushedAt: string | null, prs = 1, stars = [3]) =>
  markOf({ id: "U1", pullRequests: { totalCount: prs }, top: { nodes: stars.map((stargazerCount) => ({ stargazerCount })) }, repositories: { totalCount: 5, nodes: pushedAt ? [{ pushedAt }] : [] } });
const alice: Known = { key: "alice", id: "U1", fetchedAt: "2026-12-25T10:00:00Z", leetcode: [{ username: "Alice_LC", total: 40 }] };
const seen = (m: ReturnType<typeof look>) => new Map([["U1", m]]);

describe("who did something", () => {
  test("a push, a merged PR or a star since the last look", () => {
    const before = { U1: look("2026-12-25T09:00:00Z").mark };
    expect(movedOnGitHub([alice], seen(look("2026-12-25T09:00:00Z")), before)).toEqual([]);
    expect(movedOnGitHub([alice], seen(look("2026-12-25T11:00:00Z")), before)).toEqual(["alice"]);
    expect(movedOnGitHub([alice], seen(look("2026-12-25T09:00:00Z", 2)), before)).toEqual(["alice"]);
    expect(movedOnGitHub([alice], seen(look("2026-12-25T09:00:00Z", 1, [4])), before)).toEqual(["alice"]);
  });
  test("on the first look, only a push after we last fetched them", () => {
    expect(movedOnGitHub([alice], seen(look("2026-12-25T09:59:59Z")), {})).toEqual([]);
    expect(movedOnGitHub([alice], seen(look("2026-12-25T10:00:01Z")), {})).toEqual(["alice"]);
    expect(movedOnGitHub([alice], seen(look(null)), {})).toEqual([]);
  });
  test("someone GitHub didn't answer for hasn't moved", () => {
    expect(movedOnGitHub([alice], new Map(), { U1: "x" })).toEqual([]);
  });
  test("LeetCode by its solved count, whatever the case of the name; no answer is no change", () => {
    expect(movedOnLeetCode([alice], new Map([["alice_lc", 41]]))).toEqual(["alice"]);
    expect(movedOnLeetCode([alice], new Map([["alice_lc", 40]]))).toEqual([]);
    expect(movedOnLeetCode([alice], new Map())).toEqual([]);
  });
  test("the longest unasked come first, and nobody recent", () => {
    const at = (key: string, fetchedAt: string | null): Known => ({ ...alice, key, fetchedAt });
    const now = Date.parse("2026-12-25T12:00:00Z");
    const all = [at("new", "2026-12-25T11:30:00Z"), at("old", "2026-12-24T00:00:00Z"), at("never", null), at("older", "2026-12-20T00:00:00Z")];
    expect(longestAgo(all, 2, 3_600_000, now)).toEqual(["never", "older"]);
    expect(longestAgo(all, 9, 3_600_000, now)).toEqual(["never", "older", "old"]);
  });
  test("someone who pushes all day is still asked about in full in their turn", () => {
    const now = Date.parse("2026-12-25T12:00:00Z");
    const pushes: Known = { ...alice, fetchedAt: "2026-12-25T11:59:00Z", fullAt: "2026-12-25T03:00:00Z" };
    expect(longestAgo([pushes], 6, 5 * 3_600_000, now)).toEqual(["alice"]);
    expect(longestAgo([{ ...pushes, fullAt: "2026-12-25T11:00:00Z" }], 6, 5 * 3_600_000, now)).toEqual([]);
  });
});
