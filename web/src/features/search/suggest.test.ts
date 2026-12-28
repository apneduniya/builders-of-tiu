import { expect, test } from "bun:test";
import type { SearchEntry } from "@/lib/types";
import { edits, suggest, wantedFrom } from "./suggest";

const who = (id: string, name: string, github = id) =>
  ({ id, name, github, leetcode: null }) as unknown as SearchEntry;
const index = [
  who("rahulsen42", "Rahul Sen", "RahulSen42"),
  who("pkd", "Priya Kumari Das"),
  who("rahulbose", "Rahul Bose"),
  who("rs7", "Raj Sen"),
  who("zed", "Zoë Dutta"),
];
const ids = (path: string) => {
  const w = wantedFrom(path);
  return w ? suggest(w, index).map((p) => p.id) : [];
};

test("a typo, other capitals or a missing number find the person", () => {
  expect(ids("/u/rahul-sne/")).toEqual(["rahulsen42"]);
  expect(ids("/u/raj-sne")).toContain("rs7");
  expect(ids("/u/RahulSen42")).toEqual(["rahulsen42"]);
  expect(ids("/u/rahulsen")[0]).toBe("rahulsen42");
  expect(ids("/priya-das-")).toEqual(["pkd"]);
  expect(ids("/u/priyadas/e/gone")).toEqual(["pkd"]);
  expect(ids("/u/zo%C3%AB-dutta")).toEqual(["zed"]);
});
test("a first name offers everyone it fits, by rank", () => {
  expect(ids("/u/rahul")).toEqual(["rahulsen42", "rahulbose"]);
});
test("nothing close, page typos, deep paths and broken escapes offer nobody", () => {
  for (const p of [
    "/u/qwertyuiop",
    "/blog/rahulsen",
    "/u/ab",
    "/u/%E0%A4%A",
    "/",
  ])
    expect(ids(p)).toEqual([]);
  for (const p of ["/activty/", "/leetcod"]) expect(wantedFrom(p)).toBeNull();
});

test("stopping early never changes an answer that is close enough", () => {
  // the whole table, as it is in the books
  const slow = (a: string, b: string): number => {
    const d = Array.from({ length: a.length + 1 }, (_, i) =>
      Array.from({ length: b.length + 1 }, (_, j) => i || j),
    );
    for (let i = 0; i <= a.length; i++)
      for (let j = 0; j <= b.length; j++) {
        if (!i || !j) {
          d[i]![j] = i + j;
          continue;
        }
        const same = a[i - 1] === b[j - 1] ? 0 : 1;
        d[i]![j] = Math.min(
          d[i - 1]![j]! + 1,
          d[i]![j - 1]! + 1,
          d[i - 1]![j - 1]! + same,
        );
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
          d[i]![j] = Math.min(d[i]![j]!, d[i - 2]![j - 2]! + 1);
      }
    return d[a.length]![b.length]!;
  };
  let seed = 7;
  const next = (n: number) => {
    seed = (seed * 48271) % 2147483647;
    return seed % n;
  };
  // three letters, so that swaps and near misses are common
  const word = () =>
    Array.from({ length: next(9) }, () => "abc"[next(3)]).join("");
  for (let i = 0; i < 20_000; i++) {
    const [a, b, most] = [word(), word(), next(5)];
    const far = slow(a, b);
    expect(edits(a, b)).toBe(far);
    if (far <= most) expect(edits(a, b, most)).toBe(far);
    else expect(edits(a, b, most)).toBeGreaterThan(most);
  }
});
