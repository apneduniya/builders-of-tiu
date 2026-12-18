import { expect, test } from "bun:test";
import { fastestWayUp } from "./advice";

const part = (key: string, points: number, max: number, detail = "") => ({
  key,
  label: key,
  points,
  max,
  detail,
});

test("picks the reachable part with the most room, never tenure", () => {
  const tip = fastestWayUp([
    part("tenure", 0, 4),
    part("outside", 4, 24),
    part("impact", 0, 16),
  ]);
  expect(tip?.label).toBe("outside");
  expect(tip?.gain).toBe(20);
});

test("private-heavy consistency gets the right advice", () => {
  const tip = fastestWayUp([
    part(
      "consistency",
      5.7,
      16,
      "active in 50 of the last 52 weeks; 84% of contributions are private and count at 25%",
    ),
  ]);
  expect(tip?.text).toContain("private");
});

test("nothing to suggest when everything is full", () => {
  expect(
    fastestWayUp([part("projects", 28, 28), part("tenure", 2, 4)]),
  ).toBeNull();
});
