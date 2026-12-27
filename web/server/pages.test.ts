import { describe, expect, test } from "bun:test";
import { pagesFor, pinCards } from "./me";
import { isInternal, outOfDate, sameKey } from "./pages";

const K = "k".repeat(32);
describe("redrawing", () => {
  test("a release needs the whole key", async () => {
    expect(await sameKey(K, K)).toBe(true);
    for (const [given, key] of [
      [null, K],
      ["", K],
      [`${K}x`, K],
      [K, undefined],
      ["short", "short"], // a key too short to be one never matches
    ] as const)
      expect(await sameKey(given, key)).toBe(false);
  });
  test("the inside address is told apart", () => {
    expect(isInternal("/internal/revalidate/")).toBe(true);
    expect(isInternal("/u/internal/")).toBe(false);
  });
  test("a release leaves everyone's own page alone but the ones it names", () => {
    expect(outOfDate({ profiles: ["alice", "bob-2"], frame: false })).toEqual([
      "release",
      "owner:alice",
      "owner:bob-2",
    ]);
    expect(outOfDate({ profiles: [], frame: true })).toEqual([
      "release",
      "frame",
    ]);
  });
  test("without the names, or with something else for them, all go", () => {
    for (const profiles of [undefined, "alice", [1], ["a/../b"], ["owner:x y"]])
      expect(outOfDate({ profiles })).toEqual(["release", "frame", "profiles"]);
  });
  test("a few can be drawn again on their own", () => {
    expect(outOfDate({ again: ["alice"] })).toEqual(["owner:alice"]);
  });
  test("projects redraw their owner's page, the rest the boards too", () => {
    expect(pagesFor({ pins: "[]" }, "alice")).toEqual(["owner:alice"]);
    expect(pagesFor({ dept: "IT" }, "alice")).toContain("release");
  });
});

describe("a picked project's card", () => {
  const repo = { stars: 2, lang: "Go", homepage: "https://x.dev" };
  test("keeps the order picked and drops repos that aren't theirs", () => {
    const list = [
      { ...repo, name: "One", description: "1" },
      { ...repo, name: "Two", description: "2" },
    ];
    expect(pinCards(["two", "nope", "one"], list).map((c) => c.name)).toEqual([
      "Two",
      "One",
    ]);
  });
  test("leaves out an email address or a phone number", () => {
    const [c] = pinCards(
      ["a"],
      [{ ...repo, name: "a", description: "write to someone@example.com" }],
    );
    expect(c!.description).toBeNull();
  });
});
