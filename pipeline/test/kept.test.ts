import { afterAll, beforeAll, expect, setDefaultTimeout, test } from "bun:test";
import { rmSync, writeFileSync } from "node:fs";
import type { PersonRaw } from "../src/fetch";
import { copy } from "./fetch-copy";

// What a question that wasn't answered leaves behind, with the real fetch.ts on a copy with a data folder of its own.
setDefaultTimeout(30_000); // each run starts a process, slow on a busy machine
let c: ReturnType<typeof copy>;
beforeAll(() => void (c = copy()));
afterAll(() => rmSync(c.dir, { recursive: true, force: true }));
const people = () => JSON.parse(c.people()) as PersonRaw[];
const run = async (env: Record<string, string>) => expect(await c.start(env).exited).toBe(0);
const ben = () => people().find((p) => p.key === "ben")!;
const user = (username: string, githubUrl: string | null, count: number) => ({
  username, githubUrl, linkedinUrl: null, profile: { realName: null, school: null, countryName: null, ranking: 1 }, submitStatsGlobal: { acSubmissionNum: [{ difficulty: "All", count }] },
});
const says = (u: object | null) => JSON.stringify({ data: { matchedUser: u } });
const total = (p: PersonRaw) => p.leetcode[0]?.data?.user.submitStatsGlobal.acSubmissionNum[0]?.count;

test("days of work that couldn't be read are kept as they were, and everything is asked again next time", async () => {
  await run({});
  const before = ben().github!;
  expect(before.activity!.repos.length).toBeGreaterThan(0);
  await run({ ONLY: "ben", FAIL: "commitContributionsByRepository" });
  const kept = ben().github!;
  expect(kept.activity).toEqual(before.activity);
  expect(kept.fetchedAt > before.fetchedAt).toBe(true);
  expect(kept.fullAt).toBeUndefined();
  await run({ ONLY: "ben", MOVED: "ben" });
  expect(ben().github!.fullAt).toBe(ben().github!.fetchedAt);
});

test("a guessed LeetCode account is asked about each time once it is theirs, and once a week while it isn't", async () => {
  await run({ ONLY: "ben", LEETCODE: says(user("ben", null, 5)) });
  writeFileSync(c.at("data", "private", "people.json"), JSON.stringify(people().map((p) => ({ ...p, leetcode: [{ username: "ben", foundIn: "guess", data: { user: user("ben", null, 5), contest: null, recentAcTimestamps: [] }, fetchedAt: new Date().toISOString() }] }))));
  await run({ ONLY: "ben", LEETCODE: says(user("ben", null, 6)) });
  expect(total(ben())).toBe(5);
  const linked = people();
  linked.find((p) => p.key === "ben")!.leetcode[0]!.data!.user.githubUrl = "https://github.com/ben";
  writeFileSync(c.at("data", "private", "people.json"), JSON.stringify(linked));
  await run({ ONLY: "ben", LEETCODE: says(user("ben", "https://github.com/ben", 7)) });
  expect(total(ben())).toBe(7);
  // an error isn't "no such user"
  await run({ ONLY: "ben", LEETCODE: JSON.stringify({ data: null, errors: [{ message: "no" }] }) });
  expect(total(ben())).toBe(7);
});
