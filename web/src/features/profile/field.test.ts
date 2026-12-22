import { describe, expect, test } from "bun:test";
import type { Level } from "@/lib/types";
import { COLS, fieldOf, layoutOf, nearest, OPEN } from "./field";

// board order: highest first
const level = (bq: number): Level =>
  bq >= 9
    ? "top"
    : bq >= 8
      ? "strong"
      : bq >= 6
        ? "builder"
        : bq >= 4
          ? "starting"
          : "newcomer";
const all = [9.6, 9.3, 9, 8, 6, 4, 1.6, 1.6, 1.6, 1.5, 0].map((bq) => ({
  bq,
  level: level(bq),
}));

describe("the board as squares", () => {
  test("everyone gets exactly one square", () => {
    const { cols } = fieldOf(all, 1);
    expect(cols).toHaveLength(COLS);
    expect(cols.flat().sort((a, b) => a - b)).toEqual(all.map((_, i) => i));
  });
  test("a level's first BQ counts towards that level, and the counts add up", () => {
    const { levels } = fieldOf(all, 1);
    expect(levels.map((l) => [l.level, l.count])).toEqual([
      ["newcomer", 5],
      ["starting", 1],
      ["builder", 1],
      ["strong", 1],
      ["top", 3],
    ]);
    expect(levels.at(-1)?.to).toBe(COLS);
  });
  test("further right is higher, to the last square: #1 stands last", () => {
    const { cols } = fieldOf(all, 1);
    // 9, 9.3 and 9.6 share a line, lowest first
    expect(cols[36]).toEqual([2, 1, 0]);
    expect(cols.flat().at(-1)).toBe(0);
  });
  test("a short line takes the next people up, but never across a level or a real gap", () => {
    const at = (bq: number) => ({ bq, level: level(bq) });
    const f = fieldOf([9.6, 9.5, 9.3, 9.3, 9.1, 9.1, 9, 8.9, 8].map(at), 2);
    expect(f.cols.slice(36, 39)).toEqual([[6, 5, 4], [3, 2, 1], [0]]);
    expect([f.cols[32], f.cols[35]]).toEqual([[8], [7]]);
  });
  test("the next step's place stands above those it passes, and only when it leaves the column", () => {
    const f = fieldOf(all, 8, { bq: 4.1, rank: 6 });
    expect(f.to).toBe(true);
    // it joins the column but not the level's count
    expect(f.cols[16]).toEqual([5, OPEN]);
    expect(f.levels[1]?.count).toBe(1);
    const small = fieldOf(all, 8, { bq: 1.7, rank: 7 });
    expect(small.to).toBe(false);
    expect(small.cols.flat()).not.toContain(OPEN);
  });
  test("a full score stays on the drawing", () => {
    expect(fieldOf([{ bq: 10, level: "top" }], 0).cols[COLS - 1]).toEqual([0]);
  });
  test("a BQ rounded up to the next level's start stays with its own level", () => {
    const f = fieldOf([{ bq: 8, level: "builder" }], 0);
    expect(f.cols[31]).toEqual([0]);
    expect(f.levels.map((l) => l.count)).toEqual([0, 0, 1, 0, 0]);
  });
});

describe("pointing at a square", () => {
  const cols = [[0, 1, 2, 3], [4], []];
  test("finds the square under the pointer", () => {
    expect(nearest(cols, 1.5, 0.2, 3)).toEqual({ col: 0, k: 1 });
    expect(nearest(cols, 0.1, 1.5, 3)).toEqual({ col: 0, k: 3 });
  });
  test("falls to the column's last square above or beside the pile", () => {
    expect(nearest(cols, 2.9, 9, 3)).toEqual({ col: 0, k: 3 });
    expect(nearest(cols, 5.9, 0, 3)).toEqual({ col: 1, k: 0 });
  });
  test("nobody in an empty column, or off the drawing", () => {
    expect(nearest(cols, 6.5, 0, 3)).toBeNull();
    expect(nearest(cols, -0.2, 0, 3)).toBeNull();
    expect(nearest(cols, 9.1, 0, 3)).toBeNull();
  });
});

describe("where the photo goes", () => {
  // `n` people at each BQ, highest first; `me` counts from the top
  const board = (...piles: [number, number][]) =>
    piles.flatMap(([bq, n]) =>
      Array.from({ length: n }, () => ({ bq, level: level(bq) })),
    );
  const top = board([9.6, 2], [9.3, 2], [9.1, 3], [1.6, 48]);

  test("above a low pile, centred on their own place in line", () => {
    const { me, head } = layoutOf(fieldOf(top, 2), 3);
    expect(me).toMatchObject({ from: 36, x: 4, y: 0, side: "up" });
    expect(me.box).toEqual({ x: 2.5, y: 1 });
    expect(head).toBe(0);
  });
  test("beside the tallest pile, so the drawing doesn't grow", () => {
    const { me, cols, head } = layoutOf(fieldOf(top, 30), 3);
    expect(me).toMatchObject({ x: 20, side: "right" });
    expect(cols[6]?.[me.y * 3 + 2]).toBe(30);
    expect(head).toBeLessThanOrEqual(2);
  });
  test("under the axis when squeezed between taller piles", () => {
    const valley = board([1.1, 40], [0.9, 2], [0.6, 40]);
    const { me, cols } = layoutOf(fieldOf(valley, 41), 2);
    expect(me.side).toBe("down");
    expect(cols[3]!.slice(0, 2)).toContain(41);
  });
  test("the next rank keeps clear of the photo", () => {
    const f = fieldOf(top, 6, { bq: 9.4, rank: 3 });
    for (const per of [3, 2] as const) {
      const { me, to } = layoutOf(f, per);
      if (!me.box || !to?.box || me.side !== "up" || to.side !== "up") continue;
      expect(Math.abs(to.box.x - me.box.x)).toBeGreaterThanOrEqual(4);
    }
  });
});
