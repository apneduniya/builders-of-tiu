import { expect, test } from "bun:test";
import { heightFor, layWall, paintWall, WALLS } from "./wall";

test("the wall is a true rectangle of exactly one brick per student", () => {
  for (const size of WALLS)
    for (const n of [120, 306, 307, 308, 325, 640])
      for (const w of [size.at, size.at - 13, size.at + 31]) {
        const bricks = layWall(size, n, w);
        expect(bricks.length).toBe(n);
        expect(bricks.every((b) => b.w >= 2)).toBe(true);
        const across = new Map<number, number>();
        for (const b of bricks)
          across.set(b.row, (across.get(b.row) ?? 0) + b.w);
        expect([...across.values()].every((v) => v === w)).toBe(true);
      }
});

test("only your own brick is blue, and only once you've picked yourself", () => {
  const blue = (me: string | null) => {
    const { out } = paintWall(WALLS[2], 307, 360, me);
    let c = 0;
    for (let i = 0; i < out.length; i += 4)
      if (out[i] === 0x2f && out[i + 2] === 0xea) c++;
    return c;
  };
  expect(blue(null)).toBe(0);
  expect(blue("someone")).toBeGreaterThan(0);
  expect(blue("someone")).toBeLessThan(60);
  expect(heightFor(WALLS[2], 307)).toBe(59);
});
