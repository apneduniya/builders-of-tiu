import { expect, test } from "bun:test";
import type { Person } from "@/lib/types";
import { pathOf, raceOf, spread } from "./race";

const day = (n: number) =>
  new Date(Date.UTC(2026, 11, 26 - n)).toISOString().slice(0, 10);
const who = (id: string, ranks: (number | null)[]) =>
  ({
    id,
    name: id,
    avatar: false,
    gh: {
      rank: ranks.at(-1),
      history: ranks.flatMap((r, i) =>
        r == null ? [] : [[day(ranks.length - 1 - i), r]],
      ),
    },
  }) as unknown as Person;

test("the places around someone, and who held them", () => {
  const me = who("me", [3, 4, 1]);
  const people = [
    me,
    who("a", [1, 1, 2]),
    who("new", [null, null, 4]),
    who("far", [40, 41, 42]),
  ];
  const race = raceOf(me, people, 180)!;
  expect([race.from, race.to]).toEqual([1, 5]);
  expect(race.ago).toEqual([2, 1, 0]);
  expect(race.labels).toEqual(["24 Dec", "25 Dec", "26 Dec"]);
  expect(race.others.map((o) => [o.id, o.ranks])).toEqual([
    ["a", [1, 1, 2]],
    ["new", [null, null, 4]],
  ]);
});

test("the rows stay on the board and never fewer than five", () => {
  const rows = (ranks: number[], of: number) => {
    const r = raceOf(who("me", ranks), [], of)!;
    return [r.from, r.to];
  };
  expect(rows([1, 1, 1], 180)).toEqual([1, 5]);
  expect(rows([50, 50, 50], 180)).toEqual([48, 52]);
  expect(rows([180, 180, 180], 180)).toEqual([176, 180]);
  expect(rows([2, 3, 2], 3)).toEqual([1, 3]);
});

test("a long climb is drawn alone", () => {
  const race = raceOf(who("me", [41, 97, 5]), [who("a", [5, 41, 6])], 180)!;
  expect([race.from, race.to, race.others.length]).toEqual([5, 97, 0]);
  expect(race.close).toBe(false);
});

test("nothing to draw before the third day, or for someone resting", () => {
  expect(raceOf(who("me", [3, 4]), [], 180)).toBeNull();
  expect(raceOf(who("me", [3, 4, null]), [], 180)).toBeNull();
});

test("a line goes through its points and never past them", () => {
  const ys = [16, 112, 80, 80, 48, 16];
  const d = pathOf(ys.map((y, i) => ({ x: i * 100, y })));
  const n = [...d.matchAll(/-?[\d.]+/g)].map(Number);
  expect(n.slice(0, 2)).toEqual([0, 16]);
  for (let i = 0; i < ys.length - 1; i++) {
    const [, y1, , y2, x, y] = n.slice(2 + i * 6, 8 + i * 6);
    expect([x, y]).toEqual([(i + 1) * 100, ys[i + 1]!]);
    const [lo, hi] = [Math.min(ys[i]!, y!), Math.max(ys[i]!, y!)];
    for (const c of [y1!, y2!]) {
      expect(c).toBeGreaterThanOrEqual(lo);
      expect(c).toBeLessThanOrEqual(hi);
    }
  }
  expect(pathOf([{ x: 5, y: 5 }])).toBe("");
});

test("the days drawn are spread out, with both ends", () => {
  const month = Array.from({ length: 31 }, (_, i) => 30 - i);
  expect(spread(month, 600, 100).map((i) => month[i])).toEqual([
    30, 25, 20, 15, 10, 5, 0,
  ]);
  expect(spread([10, 9, 7, 6, 5, 4, 3, 2, 1, 0], 290, 64)).toEqual([
    0, 2, 4, 7, 9,
  ]);
  expect(spread([3, 1, 0], 600, 100)).toEqual([0, 1, 2]);
});
