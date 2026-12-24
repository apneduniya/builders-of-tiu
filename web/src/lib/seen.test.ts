import { beforeEach, expect, test } from "bun:test";
import { feedKey, openFeed, SEEN, unseen, VISIT_MS } from "./seen";

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  globalThis.localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  } as Storage;
});
const open = (keys: string[], now: number) =>
  openFeed(keys, SEEN, VISIT_MS, now);

test("a first visit has nothing new, on the feed or in the header", () => {
  expect(open(["a", "b"], 0)).toEqual([]);
  store.clear();
  expect(unseen(["a", "b"])).toBe(0);
  expect(unseen(["c", "a", "b"])).toBe(1); // the first page opened set the start
});

test("new events are marked for the whole visit, then not again", () => {
  open(["a"], 0);
  const later = VISIT_MS * 10;
  expect(open(["b", "a"], later)).toEqual(["b"]);
  expect(unseen(["b", "a"])).toBe(0); // the header clears once the feed is open
  expect(open(["b", "a"], later + 60_000)).toEqual(["b"]); // a reload keeps them
  expect(open(["c", "b", "a"], later + 120_000)).toEqual(["c", "b"]);
  expect(open(["c", "b", "a"], later + VISIT_MS * 3)).toEqual([]);
});

test("a day's PRs that grow are new again", () => {
  open([feedKey({ id: "x", count: 1 })], 0);
  expect(open([feedKey({ id: "x", count: 3 })], VISIT_MS * 2)).toEqual(["x.3"]);
});

test("broken or blocked storage marks nothing", () => {
  store.set(SEEN, "{oops");
  expect(open(["a"], 0)).toEqual([]);
  expect(store.has(SEEN)).toBe(false); // so the next visit can start again
  globalThis.localStorage = {
    getItem() {
      throw new Error("blocked");
    },
  } as unknown as Storage;
  expect(open(["a"], 0)).toEqual([]);
  expect(unseen(["a"])).toBe(0);
});
