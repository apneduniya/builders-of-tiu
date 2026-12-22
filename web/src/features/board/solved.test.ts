import { expect, test } from "bun:test";
import { pile, unitFor } from "./solved";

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
  expect(p.paths[0]).toStartWith(`M0 ${p.height - 6}h6`);
  expect(p.paths.map((d) => d.split("M").length - 1)).toEqual(p.squares);
});

test("a few hard problems still show, and none draws nothing", () => {
  expect(pile([5000, 1000, 2]).squares[2]).toBe(1);
  expect(pile([0, 0, 0])).toMatchObject({ height: 0, paths: ["", "", ""] });
});
