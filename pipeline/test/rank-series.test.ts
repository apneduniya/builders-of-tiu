import { expect, test } from "bun:test";
import { type History, rankSeries } from "../src/history";

test("the rank chart gets every day of the last 30, and one a week before that", () => {
  const today = "2026-12-27";
  const date = (ago: number) => new Date(Date.parse(today) - ago * 86_400_000).toISOString().slice(0, 10);
  const history: History = Array.from({ length: 60 }, (_, i) => ({ date: date(60 - i), ranks: { a: [60 - i, null] } }));
  const days = rankSeries(history, today, "a", 0, 7);
  expect(days.at(-1)).toEqual([today, 7]);
  expect(days.filter(([d]) => d >= date(30))).toHaveLength(31);
  const older = days.filter(([d]) => d < date(30)).length;
  expect(older).toBeGreaterThanOrEqual(4);
  expect(older).toBeLessThanOrEqual(6);
});
