import { describe, expect, test } from "bun:test";
import { removedPaths } from "../src/removed";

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
