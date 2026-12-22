import { expect, test } from "bun:test";
import { barHeights, longestRun, runDates } from "./year";

test("the longest run, the first of a tie, and none at all", () => {
  expect(longestRun([0, 1, 1, 0, 3, 1, 2])).toEqual({ at: 4, n: 3 });
  expect(longestRun([1, 1, 0, 1, 1])).toEqual({ at: 0, n: 2 });
  expect(longestRun([0, 0])).toEqual({ at: 0, n: 0 });
});

test("a run's dates cross months, and one day is one date", () => {
  expect(runDates("2026-01-30", 1, 3)).toBe("31 Jan – 2 Feb");
  expect(runDates("2026-01-30", 0, 1)).toBe("30 Jan");
});

test("a quiet week still shows, an empty one doesn't", () => {
  expect(barHeights([0, 1, 500, 1000], 18)).toEqual([0, 2, 9, 18]);
  expect(barHeights([0, 0], 18)).toEqual([0, 0]);
});
