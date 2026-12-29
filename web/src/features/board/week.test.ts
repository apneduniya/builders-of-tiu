import { describe, expect, test } from "bun:test";
import { aligned, columnPaths, compared, weekOf } from "./week";

const zeros = (n: number) => Array<number>(n).fill(0);
// 35 days each: active both weeks, only this week, only last week, never
const daily = [
  [...zeros(21), 0, 0, 0, 0, 0, 0, 2, 9, 0, 0, 0, 0, 0, 1],
  [...zeros(28), 3, 0, 0, 0, 0, 0, 0],
  [...zeros(21), 5, 0, 0, 0, 0, 0, 0, ...zeros(7)],
  zeros(35),
];

describe("this week", () => {
  const w = weekOf(daily, "2026-12-18");
  test("counts students, not contributions, in both weeks", () => {
    expect([w.active, w.before]).toEqual([2, 2]);
  });
  test("days run up to the snapshot's last day", () => {
    expect(w.days.map((d) => d.date)).toEqual([
      "2026-12-12",
      "2026-12-13",
      "2026-12-14",
      "2026-12-15",
      "2026-12-16",
      "2026-12-17",
      "2026-12-18",
    ]);
  });
  test("one square per student, the busiest first", () => {
    expect(w.days[0]).toMatchObject({ students: 2, contributions: 12 });
    expect(w.days[0]!.levels[0]!).toBeGreaterThan(w.days[0]!.levels[1]!);
    expect(w.days[1]).toMatchObject({ students: 0, levels: [] });
  });
  test("a week with nobody still draws", () => {
    const none = weekOf([zeros(35)], "2026-12-18");
    expect(none.active).toBe(0);
    expect(columnPaths([], 0).paths).toEqual([]);
  });
});

test("the comparison says how the two weeks relate", () => {
  const c = (active: number, before: number) =>
    compared({ active, before, days: [] });
  expect(c(48, 55)).toBe("7 fewer than last week");
  expect(c(55, 48)).toBe("7 more than last week");
  expect(c(5, 5)).toBe("the same as last week");
});

test("a column draws every student and is 34px wide", () => {
  for (const n of [1, 30, 36, 37, 64, 65, 90]) {
    const { width, paths } = columnPaths(Array(n).fill(2), n);
    expect(width).toBe(34);
    expect(new Set(paths[0]![1].match(/M\d+ \d+/g)).size).toBe(n);
  }
});

test("everyone's days stand under their own date, also just after midnight, whoever is first in the list", () => {
  const until = (end: string, ...days: number[]) => ({
    end,
    daily: [...zeros(35 - days.length), ...days],
  });
  const people = [
    until("2026-12-28", 1, 0), // asked about since midnight: worked on the 27th
    until("2026-12-27", 2), // not yet: worked on the 27th too
    until("2026-12-27", 3),
  ];
  for (const some of [people, people.toReversed()]) {
    const { daily, end } = aligned(some)!;
    const days = weekOf(daily, end).days.slice(-2);
    expect(days.map((d) => [d.date, d.students])).toEqual([
      ["2026-12-27", 3],
      ["2026-12-28", 0],
    ]);
  }
  expect(aligned([])).toBeNull();
});
