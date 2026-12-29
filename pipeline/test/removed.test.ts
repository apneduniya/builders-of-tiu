import { describe, expect, test } from "bun:test";
import { suppressedIds, removedAccounts, removedPaths, withRenames } from "../src/removed";

describe("removed people's addresses", () => {
  test("page and both photos, for the reject and suppress lists, by the id the page had", () => {
    expect(removedPaths({ reject_tiu: ["bob"] }, ["lc:Some_One"], new Set())).toEqual([
      "/u/bob", "/u/bob/", "/avatars/bob-96.webp", "/avatars/bob-160.webp", "/avatars/bob-256.webp",
      "/u/lc-some-one", "/u/lc-some-one/", "/avatars/lc-some-one-96.webp", "/avatars/lc-some-one-160.webp", "/avatars/lc-some-one-256.webp",
    ]);
  });
  test("never someone who is listed, and each person once", () => {
    expect(removedPaths({ reject_tiu: ["alice", "bob"] }, ["Bob"], new Set(["alice"]))).toHaveLength(5);
    expect(removedPaths({}, [], new Set(["alice"]))).toEqual([]);
  });
});

describe("someone taken off who changes their GitHub username", () => {
  const old = { login: "old-name", id: "U_1" };
  const now = { login: "New-Name", id: "U_1" };
  const other = { login: "carol", id: "U_2" };
  const lists = (manual: { reject_tiu?: string[] }, suppress: string[], accounts: typeof old[], known = {}) =>
    withRenames(manual, suppress, accounts, removedAccounts(manual, suppress, accounts, known));

  test("stays off under the new one, on whichever list they are, and nobody else does", () => {
    expect(lists({ reject_tiu: ["old-name"] }, [], [now, other, old])).toEqual({ manual: { reject_tiu: ["old-name", "new-name"] }, suppress: [] });
    expect(lists({}, ["Old-Name"], [now, other, old]).suppress).toEqual(["Old-Name", "new-name", "old-name"]);
  });
  test("also once nothing we fetched has the old name", () => {
    const known = removedAccounts({ reject_tiu: ["old-name"] }, [], [old], {});
    expect(lists({ reject_tiu: ["old-name"] }, [], [now, other], known).manual.reject_tiu).toContain("new-name");
  });
  test("also when someone else has the old name now", () => {
    expect(removedAccounts({ reject_tiu: ["old-name"] }, [], [{ login: "old-name", id: "U_3" }], { "old-name": "U_1" })).toEqual({ "old-name": "U_1" });
  });
  test("a name taken off the lists is forgotten, and one without an account matches nobody", () => {
    expect(removedAccounts({}, ["lc:some_one"], [now, other], { "old-name": "U_1" })).toEqual({});
    expect(lists({ reject_tiu: ["gone"] }, ["lc:some_one"], [now, other])).toEqual({ manual: { reject_tiu: ["gone"] }, suppress: ["lc:some_one"] });
  });
});

test("a suppressed person's ids: a GitHub name, or a LeetCode one with an underscore; never someone listed now", () => {
  expect([...suppressedIds(["Some_User", "lc:plain-user"], new Set())].sort()).toEqual(["lc-plain-user", "lc-some-user", "some-user"]);
  expect(suppressedIds(["ann"], new Set(["ann"])).has("ann")).toBe(false);
});
