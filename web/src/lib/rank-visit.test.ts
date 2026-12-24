import { beforeEach, expect, test } from "bun:test";
import { openRank, rankKey } from "./rank-visit";
import { VISIT_MS } from "./seen";

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  globalThis.localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
  } as Storage;
});
const DAY = 86_400_000;
const open = (rank: number | null, now: number, id = "a") =>
  openRank("github", id, rank, now);

test("says how far you rose, for the whole visit and only that visit", () => {
  expect(open(18, 0)).toBeNull(); // a first visit has nothing to compare with
  expect(open(18, 60_000)).toBeNull();
  expect(open(15, DAY)).toEqual({ places: 3, rank: 15 });
  expect(open(15, DAY + 60_000)).toEqual({ places: 3, rank: 15 }); // a reload
  expect(open(14, DAY + 120_000)).toEqual({ places: 4, rank: 14 }); // a sync landed meanwhile
  expect(open(14, DAY + VISIT_MS * 3)).toBeNull();
});

test("a rank that fell or stayed says nothing", () => {
  open(15, 0);
  expect(open(20, DAY)).toBeNull();
  expect(open(20, DAY * 2)).toBeNull();
  expect(open(19, DAY * 3)).toEqual({ places: 1, rank: 19 });
});

test("getting a rank after resting is news; losing it isn't", () => {
  open(null, 0);
  expect(open(80, DAY)).toEqual({ places: null, rank: 80 });
  expect(open(null, DAY * 2)).toBeNull();
});

test("each board and each person has their own", () => {
  open(15, 0);
  expect(openRank("leetcode", "a", 3, DAY)).toBeNull();
  expect(open(2, DAY, "b")).toBeNull();
});

test("broken or blocked storage says nothing", () => {
  store.set(rankKey("github"), "{oops");
  expect(open(15, 0)).toBeNull();
  globalThis.localStorage = {
    getItem() {
      throw new Error("blocked");
    },
  } as unknown as Storage;
  expect(open(15, 0)).toBeNull();
});
