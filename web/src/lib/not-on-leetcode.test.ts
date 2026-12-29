import { expect, test } from "bun:test";
import { notOnLeetCode } from "./not-on-leetcode";

test("someone the board has is never asked to get on it, nor anyone before that is known", () => {
  expect(notOnLeetCode(undefined)).toBe(false);
  expect(notOnLeetCode({ leetcode: "asha-lc" })).toBe(false);
  expect(notOnLeetCode({ leetcode: null })).toBe(true);
  expect(notOnLeetCode(null)).toBe(true);
});
