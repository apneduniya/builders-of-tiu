import { expect, test } from "bun:test";
import { inSearch } from "./in-search";

const beginner = {
  claimed: false,
  gh: { rank: null, level: "newcomer" },
  lc: null,
};

test("a beginner's empty page stays out of search", () => {
  expect(inSearch(beginner)).toBe(false);
  expect(inSearch({ ...beginner, gh: null })).toBe(false);
});

test("claiming, a rank, the next level or LeetCode brings it in", () => {
  expect(inSearch({ ...beginner, claimed: true })).toBe(true);
  expect(inSearch({ ...beginner, gh: { rank: 170, level: "newcomer" } })).toBe(
    true,
  );
  expect(inSearch({ ...beginner, gh: { rank: null, level: "starting" } })).toBe(
    true,
  );
  expect(inSearch({ ...beginner, lc: { rank: null, level: "newcomer" } })).toBe(
    true,
  );
});
