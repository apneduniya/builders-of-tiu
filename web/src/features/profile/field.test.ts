import { describe, expect, test } from "bun:test";
import type { Level } from "@/lib/types";
import { COLS, fieldOf, nearest, OPEN } from "./field";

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
  test("this person is on the bottom line, second from the left or alone", () => {
    const crowd = fieldOf(all, 8);
    expect(crowd.me).toEqual({ col: 6, pos: 1 });
    expect(crowd.cols[6]?.[1]).toBe(8);
    expect(fieldOf(all, 0).me).toEqual({ col: 38, pos: 0 });
  });
  test("the next step's place shows only when it leaves the column", () => {
    expect(fieldOf(all, 8, 1.7).to).toBeUndefined();
    expect(fieldOf(all, 8, 4.1).to).toEqual({ col: 16, pos: 1 });
    expect(fieldOf(all, 8, 3).to).toEqual({ col: 12, pos: 0 });
    // the open square joins the column but not the level's count
    const f = fieldOf(all, 8, 4.1);
    expect(f.cols[16]).toEqual([5, OPEN]);
    expect(f.levels[1]?.count).toBe(1);
    expect(fieldOf(all, 1).to).toBeUndefined();
  });
  test("a full score stays on the drawing", () => {
    expect(fieldOf([{ bq: 10, level: "top" }], 0).me.col).toBe(COLS - 1);
  });
  test("a BQ rounded up to the next level's start stays with its own level", () => {
    const f = fieldOf([{ bq: 8, level: "builder" }], 0);
    expect(f.me.col).toBe(31);
    expect(f.levels.map((l) => l.count)).toEqual([0, 0, 1, 0, 0]);
  });
});

describe("pointing at a square", () => {
  const cols = [[0, 1, 2, 3], [], [4]];
  test("finds the square under the pointer", () => {
    expect(nearest(cols, 0.5, 0.2, 3, 1)).toEqual({ col: 0, k: 1 });
    expect(nearest(cols, 0.1, 1.5, 3, 1)).toEqual({ col: 0, k: 3 });
  });
  test("falls to the column's last square above or beside the pile", () => {
    expect(nearest(cols, 0.9, 9, 3, 1)).toEqual({ col: 0, k: 3 });
    expect(nearest(cols, 2.99, 0, 3, 0.9)).toEqual({ col: 2, k: 0 });
  });
  test("nobody in an empty column, or off the drawing", () => {
    expect(nearest(cols, 1.5, 0, 3, 1)).toBeNull();
    expect(nearest(cols, -0.2, 0, 3, 1)).toBeNull();
    expect(nearest(cols, 3.1, 0, 3, 1)).toBeNull();
  });
});
