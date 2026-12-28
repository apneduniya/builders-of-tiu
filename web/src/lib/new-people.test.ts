import { expect, test } from "bun:test";
import {
  type NewPerson,
  placeWithNew,
  searchWithNew,
  withNew,
} from "./new-people";
import type { Row, SearchEntry } from "./types";

const row = (id: string, rank: number | null, score: number) =>
  ({ id, rank, score }) as Row;
const person = (id: string, rank: number | null, score: number) =>
  ({ id, login: id, name: id, rank, score, photo: null }) as NewPerson;
const board = [
  row("a", 1, 90),
  row("b", 2, 80),
  row("c", 3, 70),
  row("rest", null, 40),
];
const order = (rows: Row[]) => rows.map((r) => [r.id, r.rank]);

test("a new person takes their place and everyone below moves down one", () => {
  expect(order(withNew(board, [person("new", 2, 85)]))).toEqual([
    ["a", 1],
    ["new", 2],
    ["b", 3],
    ["c", 4],
    ["rest", null],
  ]);
});

test("several at once, one of them resting", () => {
  const news = [
    person("low", 4, 60),
    person("second", 2, 82),
    person("first", 2, 88),
    person("idle", null, 50),
  ];
  expect(order(withNew(board, news))).toEqual([
    ["a", 1],
    ["first", 2],
    ["second", 3],
    ["b", 4],
    ["c", 5],
    ["low", 6],
    ["idle", null],
    ["rest", null],
  ]);
});

test("someone the build already has is never there twice", () => {
  expect(withNew(board, [person("b", 2, 80)])).toBe(board);
});

test("search agrees with the board", () => {
  const list = board.map((r) => ({ id: r.id, gh: r.rank }) as SearchEntry);
  const got = searchWithNew(list, [person("new", 2, 85)]);
  expect(got.map((e) => [e.id, e.gh])).toEqual([
    ["a", 1],
    ["b", 3],
    ["c", 4],
    ["rest", null],
    ["new", 2],
  ]);
});

test("one person's place is the same as in everyone's rows", () => {
  const several = [
    person("low", 4, 60),
    person("second", 2, 82),
    person("first", 2, 88),
    person("idle", null, 50),
  ];
  for (const news of [[], several]) {
    const all = withNew(board, news);
    for (const id of [...board, ...news].map((p) => p.id)) {
      const one = placeWithNew(
        board.find((r) => r.id === id) ?? null,
        id,
        news,
      );
      expect(one, id).toEqual(all.find((r) => r.id === id)!);
    }
  }
  expect(placeWithNew(null, "nobody", several)).toBeNull();
});
