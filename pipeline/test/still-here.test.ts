import { expect, test } from "bun:test";
import { rmSync, writeFileSync } from "node:fs";
import { decide } from "../src/build";
import { type PersonRaw, stillHere, stillTiu } from "../src/fetch";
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

const says = (bio: string | null, id = "U_ann"): PersonRaw =>
  ({ key: "ann", sources: [], leetcode: [], github: { user: { id, login: "ann", name: "Ann", bio, company: null, location: null, organizations: { nodes: [] } }, readmeLinks: { leetcode: [], linkedin: [] } } }) as unknown as PersonRaw;
const TIU = "CSE at Techno India University";

test("taking TIU out of a bio keeps someone on the board, fetch after fetch, until they are taken off by hand", () => {
  const once = { ...says("Builds things"), tiuWas: stillTiu(says(TIU), says("Builds things")) };
  const twice = { ...says(null), tiuWas: stillTiu(once, says(null)) };
  for (const p of [once, twice]) expect(decide(p, {}).tiu?.evidence).toBe("GitHub bio mentions Techno India University");
  expect(decide(twice, { reject_tiu: ["ann"] }).tiu).toBeNull();
  expect(stillTiu(twice, says(TIU))).toBeUndefined(); // it says so itself again
});

test("nobody gets TIU who never had it, nor from the account that had their username before", () => {
  expect(stillTiu(says("Builds things"), says("Builds more"))).toBeUndefined();
  expect(stillTiu(says(TIU), says("Builds things", "U_someone_else"))).toBeUndefined();
});

test("a LeetCode school is kept too, but not from an account that turned out to be someone else's", () => {
  const with_ = (school: string | null, username = "ann_lc"): PersonRaw =>
    ({ key: "lc:ann_lc", sources: [], leetcode: [{ username, foundIn: "seed", fetchedAt: "", data: { user: { username, githubUrl: null, linkedinUrl: null, profile: { realName: "Ann", school } } } }] }) as unknown as PersonRaw;
  expect(stillTiu(with_("Techno India University"), with_(null))?.evidence).toContain("LeetCode school");
  expect(stillTiu(with_("Techno India University"), with_(null, "other"))).toBeUndefined();
});

test("a fetch writes it down: the bio said TIU last time and doesn't now", async () => {
  const c = copy();
  try {
    expect(await c.start({}).exited).toBe(0);
    const people = JSON.parse(c.people()) as PersonRaw[];
    people.find((p) => p.key === "ben")!.github!.user.bio = TIU;
    writeFileSync(c.at("data", "private", "people.json"), JSON.stringify(people));
    for (const MOVED of ["ben", ""]) {
      expect(await c.start({ ONLY: "ben", MOVED }).exited).toBe(0);
      const [ann, ben] = ["ann", "ben"].map((k) => (JSON.parse(c.people()) as PersonRaw[]).find((p) => p.key === k)!);
      expect(ben!.github!.user.bio).toBe("Builds things");
      expect(decide(ben!, {}).tiu?.value).toBe("TIU");
      expect(decide(ann!, {}).tiu).toBeNull();
    }
  } finally {
    rmSync(c.dir, { recursive: true });
  }
});
