import { expect, test } from "bun:test";
import { daily } from "./behind";

test("changes in rank become one rank a day, from the first day known", () => {
  const h: [string, number][] = [
    ["2026-12-18", 9],
    ["2026-12-20", 7],
  ];
  expect(daily(h, "2026-12-22T10:00:00Z", 26)).toEqual([9, 9, 7, 7, 7]);
  expect(daily(h, "2026-12-22T10:00:00Z", 2)).toEqual([7, 7]);
  expect(daily([], "2026-12-22T10:00:00Z", 26)).toEqual([]);
});
