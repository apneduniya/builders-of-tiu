import { afterAll, beforeAll, expect, setDefaultTimeout, test } from "bun:test";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { movedOnGitHub } from "../src/changes";
import { Line, seen } from "../src/line";

// fetch.ts as the watcher runs it for someone who changed a setting, on a copy with a data folder of its own. The pretend
// GitHub knows no accounts, only repos: who it was asked about in full comes back as "not found".
const dir = mkdtempSync(join(tmpdir(), "tiu-settings-"));
const at = (...p: string[]) => join(dir, ...p);
setDefaultTimeout(30_000); // each run starts a process, slow on a busy machine
const HOUR = 3_600_000;
const ago = (h: number) => new Date(Date.now() - h * HOUR).toISOString();
const save = (file: string, data: unknown) => writeFileSync(at("data", "private", file), JSON.stringify(data));

beforeAll(() => {
  mkdirSync(at("data", "private", "joined"), { recursive: true });
  mkdirSync(at("pipeline"));
  cpSync(join(import.meta.dir, "..", "src"), at("pipeline", "src"), { recursive: true });
  symlinkSync(join(import.meta.dir, "..", "node_modules"), at("pipeline", "node_modules"));
  writeFileSync(at("pipeline", "pretend.ts"), `
    const repo = (name) => ({ name, isFork: false, isArchived: false, isPrivate: false, stargazerCount: 0, forkCount: 0, createdAt: "2026-01-01T00:00:00Z", pushedAt: "2026-12-01T00:00:00Z", homepageUrl: null, diskUsage: 500, description: null, primaryLanguage: null, languages: { edges: [] }, defaultBranchRef: null });
    const user = (username) => ({ username, profile: { realName: null, school: null, countryName: null, ranking: 1 }, githubUrl: null, linkedinUrl: null, submitStatsGlobal: { acSubmissionNum: [{ difficulty: "All", count: 5 }] } });
    globalThis.fetch = async (u, i) => {
      const { variables } = JSON.parse(i?.body ?? "{}");
      if (String(u).includes("leetcode.com")) return Response.json({ data: { matchedUser: user(variables.u) } });
      console.log("asked GitHub " + (variables?.n ? "repo " + variables.n : "all"));
      return Response.json(variables?.n ? { data: { user: { repository: repo(variables.n) } } } : { errors: [{ type: "NOT_FOUND", message: "no such user" }] });
    };`);
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const claim = (o = {}) => ({ github_id: "U_ann", person_id: "ann", login: "ann", class_of: null, dept: null, linkedin: null, leetcode: null, leetcode_verified_at: null, hidden: 0, claimed_at: ago(900), ...o });
const github = (hours: number, bio = "had") => ({ user: { id: "U_ann", login: "ann", bio, organizations: { nodes: [] }, repositories: { nodes: [{ name: "one" }] } }, prs: [], prTotal: 0, activity: { repos: [] }, readmeLinks: { leetcode: [], linkedin: [] }, fetchedAt: ago(hours) });

/** What GitHub was asked, and what we have of them afterwards. */
async function run(has: object | null, o: { claim?: object; joins?: object[]; env?: Record<string, string> } = {}) {
  save("candidates.json", [{ github: "ann", sources: [] }]);
  save("people.json", has ? [{ key: "ann", sources: [], leetcode: [], github: has }] : []);
  save("claims.json", { exportedAt: ago(0), claims: [claim(o.claim)], joins: o.joins ?? [] });
  const p = Bun.spawn(["bun", "--preload", "./pretend.ts", "src/fetch.ts"], { cwd: at("pipeline"), env: { ...process.env, GITHUB_TOKEN: "x", FETCH_ALL: "", SETTING: "1", ONLY: "ann", ...o.env }, stdout: "pipe", stderr: "pipe" });
  const [out, err, code] = await Promise.all([new Response(p.stdout).text(), new Response(p.stderr).text(), p.exited]);
  if (code) throw new Error(err);
  const asked = [...new Set([...out.matchAll(/^asked GitHub (.*)$/gm)].map((m) => m[1]!))];
  return { asked, person: JSON.parse(readFileSync(at("data", "private", "people.json"), "utf8"))[0] };
}
const joined = (hours: number) => [{ github_id: "U_ann", login: "ann", class_of: null, dept: null, created_at: ago(hours), status: "joined" }];

test("linking LeetCode asks LeetCode, not GitHub, however old our copy is, and leaves their turn for a full fetch as it was", async () => {
  const had = github(30);
  const { asked, person } = await run(had, { claim: { leetcode: "ann-lc", leetcode_verified_at: ago(0) } });
  expect(asked).toEqual([]);
  expect(person.leetcode.map((l: { username: string; data: unknown }) => [l.username, !!l.data])).toEqual([["ann-lc", true]]);
  expect(person.github).toEqual(had);
});

test("a picked repo we don't have is the only thing asked for", async () => {
  const { asked, person } = await run(github(5), { claim: { pins: '["one","new"]' } });
  expect(asked).toEqual(["repo new"]);
  expect(person.github.pinned.map((r: { name: string }) => r.name)).toEqual(["new"]);
});

test("someone new, someone whose days we never got, and everyone the watcher fetches for another reason are asked about in full", async () => {
  expect((await run(null)).asked).toEqual(["all"]);
  expect((await run({ ...github(5), activity: undefined })).asked).toEqual(["all"]);
  expect((await run(github(5), { env: { SETTING: "", FETCH_ALL: "1" } })).asked).toEqual(["all"]);
});

test("someone who joined after we last asked gets a full fetch, or the one made when they joined; later settings don't", async () => {
  expect((await run(github(5), { joins: joined(0.1) })).asked).toEqual(["all"]);
  expect((await run(github(5), { joins: joined(200) })).asked).toEqual([]);
  writeFileSync(at("data", "private", "joined", "ann.json"), JSON.stringify(github(0.05, "as they joined")));
  const { asked, person } = await run(github(5), { joins: joined(0.1) });
  expect([asked, person.github.user.bio]).toEqual([[], "as they joined"]);
});

test("what a new joiner pushes in their first hours is asked for, not read from the copy made when they joined", async () => {
  const copy = github(1, "as they joined");
  writeFileSync(at("data", "private", "joined", "ann.json"), JSON.stringify(copy));
  const pushed = { joins: joined(1), env: { SETTING: "", FETCH_ALL: "1", MOVED: "ann" } };
  expect((await run(copy, pushed)).asked).toEqual(["all"]);
  expect((await run(github(0.5), pushed)).asked).toEqual(["all"]);
  // not on the board yet: the copy is what puts them there
  const { asked, person } = await run(null, pushed);
  expect([asked, person.github.user.bio]).toEqual([[], "as they joined"]);
});

test("a push isn't forgotten when its owner changes a setting before it was fetched", () => {
  const line = new Line();
  const mark = { id: "U_ann", mark: "2026-12-28T10:00:00Z 1 1" };
  line.add("ann", { why: "GitHub", mark });
  line.add("ann", { why: "claims" });
  const batch = line.next(6);
  const old = new Map([["ann", "2026-12-28T04:00:00Z"]]);
  expect(seen(batch, old, old)).toEqual([]); // only the setting was dealt with
  const people = [{ key: "ann", id: "U_ann", fetchedAt: old.get("ann")!, leetcode: [] }];
  expect(movedOnGitHub(people, new Map([["U_ann", { pushed: "2026-12-28T10:00:00Z", mark: mark.mark }]]), { U_ann: "2026-12-20T10:00:00Z 1 1" })).toEqual(["ann"]);
  expect(seen(batch, old, new Map([["ann", "2026-12-28T10:01:00Z"]]))).toEqual([mark]);
});
