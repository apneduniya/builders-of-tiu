import { expect, test } from "bun:test";
import { brickOf, layWall, WALLS } from "./wall";

test("every wall has exactly one brick per student, inside its width", () => {
  for (const size of WALLS)
    for (const n of [0, 1, 34, 60, 307, 308, 325, 1200]) {
      const { bricks, h } = layWall(size, n);
      expect(bricks.length).toBe(n);
      expect(new Set(bricks.map((b) => `${b.x},${b.y}`)).size).toBe(n);
      const out = bricks.filter(
        (b) => b.x + size.bl > size.w || b.y < 0 || b.y + size.bh > h,
      );
      expect(out).toEqual([]);
    }
});

test("no brick rests on air: each course is no longer than the one under it", () => {
  for (const size of WALLS)
    for (let n = 1; n < 700; n++) {
      const per = new Map<number, number>();
      for (const b of layWall(size, n).bricks)
        per.set(b.y, (per.get(b.y) ?? 0) + 1);
      const up = [...per].sort((a, b) => b[0] - a[0]).map(([, c]) => c);
      expect(up.every((c, i) => i === 0 || c <= up[i - 1])).toBe(true);
    }
});

test("your brick is always the same one, and never under the lettering", () => {
  for (const size of WALLS) {
    const { clear } = layWall(size, 307);
    const mine = brickOf(size, 307, "someone");
    expect(mine).toEqual(brickOf(size, 307, "someone"));
    expect(clear.some((b) => b.x === mine?.x && b.y === mine.y)).toBe(true);
  }
  expect(brickOf(WALLS[0], 0, "someone")).toBeNull();
});
