import { afterEach, beforeEach, expect, test } from "bun:test";
import { forget, keep, keptKey, withKept } from "./kept";

const had = globalThis.sessionStorage;
const stored = new Map<string, string>();
beforeEach(() => {
  stored.clear();
  globalThis.sessionStorage = {
    getItem: (k: string) => stored.get(k) ?? null,
    setItem: (k: string, v: string) => void stored.set(k, v),
    removeItem: (k: string) => void stored.delete(k),
  } as unknown as Storage;
});
afterEach(() => {
  globalThis.sessionStorage = had;
});

const KEY = keptKey("asha", "asha/Notes");
const first = {
  name: "notes",
  does: "",
  kind: null as string | null,
  shots: [] as string[],
};

test("only what was changed comes back, over what the form says now", () => {
  keep(KEY, first, { ...first, does: "Shares notes", kind: "study" });
  // GitHub has another name for it by then
  expect(withKept(KEY, { ...first, name: "Notes" })).toEqual({
    name: "Notes",
    does: "Shares notes",
    kind: "study",
    shots: [],
  });
  expect(withKept(keptKey("riya", "asha/notes"), first)).toEqual(first);
  expect(withKept(keptKey("asha", "ASHA/notes"), first).does).toBe(
    "Shares notes",
  );
});

test("put back as it was, sent or left behind, nothing stays", () => {
  keep(KEY, first, { ...first, does: "x" });
  keep(KEY, first, { ...first });
  expect(stored.size).toBe(0);
  keep(KEY, first, { ...first, does: "x" });
  forget(KEY);
  expect(withKept(KEY, first)).toEqual(first);
});

test("what isn't ours, or no storage at all, changes nothing", () => {
  for (const odd of [
    "{",
    "null",
    '{"does":5,"shots":"a","kind":3,"new":"x"}',
  ]) {
    stored.set(KEY, odd);
    expect(withKept(KEY, first)).toEqual(first);
  }
  globalThis.sessionStorage = undefined as never;
  keep(KEY, first, { ...first, does: "x" });
  forget(KEY);
  expect(withKept(KEY, first)).toEqual(first);
});
