import { expect, test } from "bun:test";
import { courseFor, layWall, paintWall } from "./wall";

// phone, tablet, laptop, wide: the footer's size in cells
const SIZES = [
  [107, 170],
  [130, 165],
  [200, 90],
  [360, 88],
  [480, 88],
  [640, 88],
];

test("exactly one brick per student, covering the wall edge to edge", () => {
  for (const [w, h] of SIZES)
    for (const n of [120, 306, 307, 308, 325, 640]) {
      const { uy, bricks } = layWall(n, w, h);
      expect(uy).toBe(courseFor(n, w, h));
      expect(bricks.length).toBe(n);
      expect(bricks.every((b) => b.w >= 2)).toBe(true);
      const across = new Map<number, number>();
      for (const b of bricks) across.set(b.y, (across.get(b.y) ?? 0) + b.w);
      expect([...across.values()].every((v) => v === w)).toBe(true);
      expect(Math.min(...across.keys())).toBeLessThanOrEqual(0);
    }
});

test("your brick is blue once you've picked yourself, and never under the words", () => {
  const words = [{ x: 30, y: 8, w: 120, h: 50 }];
  const blue = (me: string | null) => {
    const { out } = paintWall(307, 360, 88, me, words);
    const at: number[] = [];
    for (let i = 0; i < out.length; i += 4)
      if (out[i] === 0x2f && out[i + 2] === 0xea) at.push(i / 4);
    return at;
  };
  expect(blue(null)).toEqual([]);
  for (const id of ["a", "someone", "zed", "who"]) {
    const at = blue(id);
    expect(at.length).toBeGreaterThan(0);
    expect(
      at.some((i) => {
        const x = i % 360;
        const y = Math.floor(i / 360);
        return x >= 30 && x < 150 && y >= 8 && y < 58;
      }),
    ).toBe(false);
  }
});
