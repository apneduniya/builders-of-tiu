import { expect, test } from "bun:test";
import type { SearchEntry } from "@/lib/types";
import { suggest, wantedFrom } from "./suggest";

const who = (id: string, name: string, github = id) =>
  ({ id, name, github, leetcode: null }) as unknown as SearchEntry;
const index = [
  who("rahulsen42", "Rahul Sen", "RahulSen42"),
  who("priya-das", "Priya Kumari Das"),
  who("rahulbose", "Rahul Bose"),
  who("zed", "Zoë Dutta"),
];
const ids = (path: string) => {
  const w = wantedFrom(path);
  return w ? suggest(w, index).map((p) => p.id) : [];
};

test("a typo, other capitals or a missing number find the person", () => {
  expect(ids("/u/rahul-sne/")).toEqual(["rahulsen42"]);
  expect(ids("/u/RahulSen42")).toEqual(["rahulsen42"]);
  expect(ids("/u/rahulsen")[0]).toBe("rahulsen42");
  expect(ids("/priya-das-")).toEqual(["priya-das"]);
  expect(ids("/u/priyadas/e/gone")).toEqual(["priya-das"]);
  expect(ids("/u/zo%C3%AB-dutta")).toEqual(["zed"]);
});
test("a first name offers everyone it fits, by rank", () => {
  expect(ids("/u/rahul")).toEqual(["rahulsen42", "rahulbose"]);
});
test("nothing close, page typos, deep paths and broken escapes offer nobody", () => {
  for (const p of [
    "/u/qwertyuiop",
    "/activty/",
    "/leetcod",
    "/blog/rahulsen",
    "/u/ab",
    "/u/%E0%A4%A",
    "/",
  ])
    expect(ids(p)).toEqual([]);
});
