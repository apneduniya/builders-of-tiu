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

test("the whole wall is painted", () => {
  const { out } = paintWall(307, 360, 64, true);
  for (let i = 3; i < out.length; i += 4)
    if (out[i] !== 255) throw new Error(`clear at ${i}`);
});
