import { expect, test } from "bun:test";
import { starCount } from "./stars";

test("a star count shows once it says something good, and never rounds up", () => {
  expect(starCount(null)).toBeNull();
  expect(starCount(0)).toBeNull();
  expect(starCount(9)).toBeNull();
  expect(starCount(10)).toBe("10");
  expect(starCount(999)).toBe("999");
  expect(starCount(1000)).toBe("1k");
  expect(starCount(1990)).toBe("1.9k");
  expect(starCount(131_900)).toBe("131k");
});
