import { expect, test } from "bun:test";
import { shouldShowLeetCodeNudge } from "./leetcode-nudge";

test("shows only for a signed-in member who has not linked LeetCode", () => {
  expect(shouldShowLeetCodeNudge(null, [])).toBe(false);
  expect(shouldShowLeetCodeNudge(undefined, [])).toBe(false);
  expect(
    shouldShowLeetCodeNudge({ personId: "a", leetcode: "alice" }, []),
  ).toBe(false);
  expect(shouldShowLeetCodeNudge({ personId: "a", leetcode: null }, [])).toBe(
    true,
  );
});

test("a dismissed profile hides it for good, others are unaffected", () => {
  expect(
    shouldShowLeetCodeNudge({ personId: "a", leetcode: null }, ["a"]),
  ).toBe(false);
  expect(
    shouldShowLeetCodeNudge({ personId: "b", leetcode: null }, ["a"]),
  ).toBe(true);
});

test("linked accounts are hidden even if a dismissal exists", () => {
  expect(
    shouldShowLeetCodeNudge({ personId: "a", leetcode: "alice" }, ["a"]),
  ).toBe(false);
});
