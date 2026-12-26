import { describe, expect, test } from "bun:test";
import { pagesFor, pinCards } from "./me";
import { isInternal, sameKey } from "./pages";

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
