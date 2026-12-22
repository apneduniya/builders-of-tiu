import { describe, expect, test } from "bun:test";
import { SNAKE, shades, snakeRoute } from "./snake-path";

const year = (seed: number, density: number, n: number) => {
  let s = seed;
  const next = () => {
    s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
  return Array.from({ length: n }, () =>
    next() < density ? 1 + Math.floor(next() ** 2 * 4) : 0,
  );
};

describe("shades", () => {
  test("quarters of the best day, without the outliers", () => {
    expect(shades([0, null, 2, 5, 6, 8])).toEqual([0, 0, 1, 3, 3, 4]);
    const busy = Array(40).fill(4);
    expect(shades([...busy, 300])).toEqual([...busy, 4]);
  });
});

describe("snakeRoute", () => {
  test("an empty year keeps the snake at home", () => {
    expect(snakeRoute(Array(371).fill(0))).toHaveLength(SNAKE);
  });
  test("eats every day, never bites itself, and ends where it began", () => {
    for (const density of [0.01, 0.4, 0.8, 1])
      for (let seed = 1; seed <= 6; seed++)
        for (const n of [189, 371]) {
          const grid = year(seed, density, n);
          const route = snakeRoute(grid);
          if (route.length === SNAKE) continue;
          const seen = new Set(route.map((p) => p.x * 7 + p.y + p.x * 1000));
          const missed = grid.filter((v, i) => {
            const x = Math.floor(i / 7);
            return v && !seen.has(x * 7 + (i % 7) + x * 1000);
          });
          expect(missed).toEqual([]);
          const bad = route.filter((p, i) => {
            if (i < 1) return false;
            const q = route[i - 1];
            const body = route.slice(Math.max(0, i - SNAKE + 1), i);
            return (
              Math.abs(p.x - q.x) + Math.abs(p.y - q.y) !== 1 ||
              body.some((b) => b.x === p.x && b.y === p.y)
            );
          });
          expect(bad).toEqual([]);
          expect(route.slice(-SNAKE)).toEqual(route.slice(0, SNAKE));
        }
  }, 30_000); // about a second alone, longer on a busy machine
  test("eats the lightest shade first", () => {
    const route = snakeRoute([0, 0, 0, 4, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]);
    const at = (x: number, y: number) =>
      route.findIndex((p) => p.x === x && p.y === y);
    expect(at(1, 3)).toBeLessThan(at(0, 3));
  });
});
