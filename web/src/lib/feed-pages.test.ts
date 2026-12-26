import { expect, test } from "bun:test";
import { byDay, restFrom, upTo } from "./feed-pages";

test("the feed grows by steps, and never leaves a handful behind a button", () => {
  expect(upTo(146, 1)).toBe(40);
  expect(upTo(146, 2)).toBe(80);
  expect(upTo(146, 4)).toBe(146);
  expect(upTo(50, 1)).toBe(50);
  expect(upTo(51, 1)).toBe(40);
  expect(upTo(3, 1)).toBe(3);
  expect(upTo(0, 1)).toBe(0);
  expect(upTo(146, 0)).toBe(40); // ?steps=0 or less in the address
  expect(upTo(146, 999)).toBe(146);
});

test("updates are grouped by day, in the order they come", () => {
  const e = (date: string, id: number) => ({ date, id });
  expect(byDay([e("b", 1), e("b", 2), e("a", 3)])).toEqual([
    { date: "b", items: [e("b", 1), e("b", 2)] },
    { date: "a", items: [e("a", 3)] },
  ]);
  expect(byDay([])).toEqual([]);
});

test("the rest begins after what the page has, also while a release comes in", () => {
  const keys = Array.from({ length: 146 }, (_, i) => `e${i}`);
  expect(restFrom(keys, "e39")).toBe(40);
  expect(restFrom(keys, "e38")).toBe(39); // the page is one new update ahead
  expect(restFrom(keys, "e39.2")).toBe(40); // that day's PRs grew meanwhile
});
