import { expect, test } from "bun:test";
import { rmSync, writeFileSync } from "node:fs";
import { type PersonRaw, stillHere } from "../src/fetch";
import { copy } from "./fetch-copy";

const person = (key: string, id = `U_${key}`, fetchedAt = "2026-12-20T00:00:00Z"): PersonRaw =>
  ({ key, sources: ["github-search:x"], leetcode: [], github: { user: { id, login: key }, fetchedAt } }) as unknown as PersonRaw;
const lc = (username: string, foundIn: string) => ({ username, foundIn, data: null, fetchedAt: "" }) as PersonRaw["leetcode"][number];

test("whoever no source names any more is still asked about, with the LeetCode name a list gave us", () => {
  const ben = { ...person("ben"), leetcode: [lc("ben_lc", "seed"), lc("ben", "guess")] };
  const only: PersonRaw = { key: "lc:cy_1", sources: ["seed:list"], leetcode: [lc("cy_1", "seed")] };
  expect(stillHere([person("ann"), ben, only], new Set(["ann"]))).toEqual([
    { github: "ben", leetcode: ["ben_lc"], sources: ["github-search:x"] },
    { leetcode: ["cy_1"], sources: ["seed:list"] },
  ]);
});

test("not an old username of someone we have under the new one, nor someone GitHub never answered for", () => {
  const people = [person("old", "U_same", "2026-12-01T00:00:00Z"), person("new", "U_same"), { key: "ghost", sources: [], leetcode: [], githubMissing: "not found" }];
  expect(stillHere(people, new Set(["new"]))).toEqual([]);
});

test("the search leaves someone out: their next push is fetched all the same", async () => {
  const c = copy();
  try {
    expect(await c.start({}).exited).toBe(0);
    const ben = () => (JSON.parse(c.people()) as PersonRaw[]).find((p) => p.key === "ben")!.github!.fetchedAt;
    const before = ben();
    writeFileSync(c.at("data", "private", "candidates.json"), JSON.stringify([{ github: "ann", sources: [] }]));
    expect(await c.start({ ONLY: "ben" }).exited).toBe(0);
    expect(c.asked().ben).toEqual(["far", "one", "two"]);
    expect(ben() > before).toBe(true);
    expect((JSON.parse(c.people()) as PersonRaw[]).map((p) => p.key).sort()).toEqual(["ann", "ben"]);
  } finally {
    rmSync(c.dir, { recursive: true });
  }
});
