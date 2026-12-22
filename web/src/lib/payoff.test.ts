import { expect, test } from "bun:test";
import type { Tip } from "./advice";
import { bqGain, bqOf, payoff } from "./payoff";

const tip = (key: string, points: number, max: number, detail = ""): Tip => ({
  part: { key, label: key, points, max, detail },
  gain: max - points,
  step: "",
  text: "",
});

test("one project is worth 4 points, and a tie is not a pass", () => {
  const p = payoff({ score: 5, rank: 4 }, tip("projects", 0, 28), [20, 9, 8]);
  expect(p).toEqual({ rank: 3, bq: 3.6, what: "1 more project" });
});

test("asks for as many as it takes to move up", () => {
  const p = payoff({ score: 40, rank: 2 }, tip("outside", 0, 24), [43]);
  expect(p?.what).toBe("2 more merged PRs");
  expect(p?.rank).toBe(1);
});

test("never counts past the part's cap", () => {
  expect(
    payoff({ score: 40, rank: 2 }, tip("projects", 27, 28), [42]),
  ).toBeNull();
});

test("weeks that were private-only gain only the missing three quarters", () => {
  const detail = "38 more weeks with only private or uncounted work";
  const at = (d: string) =>
    payoff({ score: 50, rank: 2 }, tip("consistency", 5, 16, d), [51])?.what;
  expect(at("")).toBe("4 more public weeks");
  expect(at(detail)).toBe("5 more public weeks");
});

test("nothing to promise at #1", () => {
  expect(
    payoff({ score: 90, rank: 1 }, tip("projects", 0, 28), [80]),
  ).toBeNull();
});

test("the BQ curve meets the pipeline's anchors", () => {
  expect([0, 10, 25, 50, 75, 100].map(bqOf)).toEqual([0, 4, 6, 8, 9, 10]);
});

test("with no rank to gain, says the BQ and no more weeks than it takes", () => {
  const detail = "38 more weeks with only private or uncounted work";
  const t = tip("consistency", 6.3, 16, detail);
  expect(bqGain({ score: 82.5, bq: 9.3 }, t)).toEqual({
    bq: 9.4,
    what: "6 more public weeks",
  });
  // a part no amount is known for promises nothing
  expect(bqGain({ score: 50, bq: 8 }, tip("rating", 0, 10))).toBeNull();
});
