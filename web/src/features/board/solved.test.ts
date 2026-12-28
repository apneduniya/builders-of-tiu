import { expect, test } from "bun:test";
import { PER_LINE_WIDE, pile, unitFor } from "./solved";

test("a square stands for a round number of problems, and the pile keeps its height", () => {
  expect(unitFor(40)).toBe(1);
  expect(unitFor(6108)).toBe(10);
  expect(unitFor(20_000)).toBe(50);
  for (const n of [1, 861, 6108, 99_999, 5_000_000])
    expect(pile([n, 0, 0]).height).toBeLessThanOrEqual(139);
});

test("squares follow the split, fill the rail's width and start at the floor", () => {
  const p = pile([2346, 3141, 621]);
  expect(p.squares).toEqual([235, 314, 62]);
  expect(p.width).toBe(300);
  const xs = p.paths.flatMap((d) => d.match(/(?<=M)\d+/g) ?? []).map(Number);
  expect(Math.max(...xs) + 6).toBe(p.width);
  expect(p.paths[0]).toStartWith(`M0 ${p.height - 6}h6`);
  expect(p.paths.map((d) => d.split("M").length - 1)).toEqual(p.squares);
});

test("the wide pile draws the same squares on fewer lines", () => {
  const split = [3938, 4589, 882];
  const [rail, wide] = [pile(split), pile(split, PER_LINE_WIDE)];
  expect(wide.squares).toEqual(rail.squares);
  expect(wide.unit).toBe(rail.unit);
  expect(wide.width).toBe(601);
  expect(wide.height).toBeLessThan(rail.height);
});

test("a few hard problems still show, and none draws nothing", () => {
  expect(pile([5000, 1000, 2]).squares[2]).toBe(1);
  expect(pile([0, 0, 0])).toMatchObject({ height: 0, paths: ["", "", ""] });
});
