import { expect, test } from "bun:test";
import { fixture } from "@pipeline/fixture";
import type { SearchEntry } from "@/lib/types";
import { match, terms } from "./match";

const who = (
  id: string,
  name: string,
  github: string | null = null,
  leetcode: string | null = null,
) => ({ id, name, github, leetcode }) as unknown as SearchEntry;

const people = [
  ...fixture().snapshot.people.map((p) =>
    who(p.id, p.name, p.github, p.leetcode),
  ),
  // what the made-up names don't have: spaces around, capitals, accents, other scripts, one handle only, nothing at all
  who("odd-1", "  Zoë  Ann Dutta ", "ZoeAnn", null),
  who("odd-2", "İrem Σίσυφος", null, "irem_s"),
  who("odd-3", "রিয়া সেন", "riya-sen", null),
  who("odd-4", "Sam", "sam.sample", "SAM"),
  who("odd-5", "", null, null),
];

/** What cmdk did with the filter search gave it until Dec 2026: a score each (keywords trimmed), then a stable sort. */
const keywordsOf = new Map(
  people.map((p) => [
    p,
    [p.name, p.github ?? "", p.leetcode ?? ""].map((k) => k.trim()),
  ]),
);
function before(query: string) {
  const t = terms(query);
  const score = (p: SearchEntry) => {
    const keywords = keywordsOf.get(p) ?? [];
    const v = keywords.join(" ").toLowerCase();
    if (!t.every((w) => v.includes(w))) return 0;
    return keywords.some((k) => k.toLowerCase().startsWith(t[0] ?? ""))
      ? 1
      : 0.6;
  };
  return people
    .map((p) => ({ p, s: score(p) }))
    .filter(({ s }) => s > 0)
    .sort((a, b) => b.s - a.s)
    .map(({ p }) => p.id);
}
const now = (query: string) => match(people, terms(query)).map((p) => p.id);

test("the same people in the same order as cmdk's own filter and sort", () => {
  const typed = new Set<string>();
  // the made-up handles are all alike, so a third of the people is enough, and all the odd ones
  for (const p of people.filter((_, i) => i % 3 === 0 || i >= 120))
    for (const k of [p.name, p.github ?? "", p.leetcode ?? ""]) {
      // every name and handle as it is typed, letter by letter, and pieces from the middle
      for (let i = 1; i <= k.length; i++) typed.add(k.slice(0, i));
      for (let i = 1; i < k.length; i += 2)
        typed.add(k.slice(i, i + 2).toUpperCase());
    }
  const one = [...typed];
  // two words, in both orders, with loose spaces
  const two = one.flatMap((a, i) => {
    const b = one[(i * 7 + 3) % one.length];
    return i % 3 ? [] : [`${a} ${b}`, `  ${b}   ${a} `];
  });
  const odd = [" ", "\t", "zzz", "@", "a".repeat(5000), "a ".repeat(500)];
  const queries = [...one, ...two, ...odd];
  expect(queries.length).toBeGreaterThan(500);
  let several = 0;
  const wrong = queries.filter((q) => {
    const ids = now(q);
    if (ids.length > 1) several++;
    return ids.join() !== before(q).join();
  });
  expect(wrong).toEqual([]);
  expect(several).toBeGreaterThan(200);
});

test("names that start with the first word come first, and each half keeps the index's order", () => {
  const index = [
    who("1", "Priya Sen"),
    who("2", "Sayan Roy"),
    who("3", "Amit Das", "sen-amit"),
    who("4", "Senjuti Pal"),
    who("5", "Kunal Bose"),
  ];
  const ids = (q: string) => match(index, terms(q)).map((p) => p.id);
  expect(ids("sen")).toEqual(["3", "4", "1"]);
  expect(ids("sen pri")).toEqual(["1"]);
  expect(ids("")).toEqual(["1", "2", "3", "4", "5"]);
  expect(ids("nobody")).toEqual([]);
});
