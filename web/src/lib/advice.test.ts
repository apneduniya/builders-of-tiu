import { expect, test } from "bun:test";
import { fastestWayUp } from "./advice";

const part = (key: string, points: number, max: number, detail = "") => ({
  key,
  label: key,
  points,
  max,
  detail,
});

test("picks the part with the most reachable room, never tenure", () => {
  const tip = fastestWayUp([
    part("tenure", 0, 4),
    part("outside", 14, 24),
    part("impact", 0, 16),
  ]);
  expect(tip?.part.key).toBe("outside");
  expect(tip?.gain).toBe(10);
});

test("private-heavy consistency gets the right advice", () => {
  const tip = fastestWayUp([
    part(
      "consistency",
      5.7,
      16,
      "built in public in 11 of the last 52 weeks; 38 more weeks with only private or uncounted work (25% each)",
    ),
  ]);
  expect(tip?.text).toContain("only private");
});

test("one private week among many public ones changes nothing", () => {
  const tip = fastestWayUp([
    part(
      "consistency",
      6.2,
      16,
      "built in public in 20 of the last 52 weeks; 1 more week with only private or uncounted work (25% each)",
    ),
  ]);
  expect(tip?.step).toBe("Build in public more weeks");
});

test("nothing to suggest when everything is full", () => {
  expect(
    fastestWayUp([part("projects", 28, 28), part("tenure", 2, 4)]),
  ).toBeNull();
});
