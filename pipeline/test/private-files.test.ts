import { afterAll, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type Candidate, fromOrg } from "../src/discover";
import { readStates, scrubStates, writeState } from "../src/feed-state";
import type { PersonRaw } from "../src/fetch";
import { copy } from "./fetch-copy";

const dir = mkdtempSync(join(tmpdir(), "tiu-states-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

test("a suppressed person leaves every past day of the private state, and nobody else does", async () => {
  const state = { at: "", scoring: "1", people: { ann: { gl: "builder" as const }, "lc-some-user": { solved: 90 } } };
  for (const date of ["2026-12-20", "2026-12-21"]) await writeState(dir, date, state);
  const days = await readStates(dir);
  await scrubStates(dir, days, new Set(["lc-some-user"]));
  for (const { state } of [...days, ...(await readStates(dir))]) expect(Object.keys(state.people)).toEqual(["ann"]);
  expect(readFileSync(join(dir, "2026-12-20.json"), "utf8")).not.toContain("some-user");
});

test("an organisation GitHub didn't answer for keeps whom we had from it; one that answered doesn't", async () => {
  const prev: Candidate[] = [
    { github: "Kid", sources: ["org-member:tiu"] },
    { github: "other", sources: ["org-member:elsewhere"] },
  ];
  const run = async (ask: (path: string) => Promise<unknown>) => {
    const got: string[] = [];
    const said = await fromOrg("tiu", prev, (login, source) => got.push(`${login} ${source}`), ask as never);
    return { got, said };
  };
  const answers = async (path: string) => (path.includes("public_members") ? [{ login: "new" }] : path.includes("/contributors") ? [{ login: "dev", type: "User" }] : [{ name: "site", fork: false }]);
  expect((await run(answers)).got).toEqual(["new org-member:tiu", "dev org-contributor:tiu"]);
  const down = await run(async (path) => {
    if (path.includes("public_members")) throw new Error("GitHub REST 502");
    return answers(path);
  });
  expect(down.got).toEqual(["dev org-contributor:tiu", "Kid org-member:tiu"]);
  expect(down.said).toContain("502");
});

test("a build takes a suppressed LeetCode name out of the past, and doesn't ask again about a match that was confirmed", async () => {
  const c = copy();
  try {
    const user = { id: "U_ann", login: "ann", name: "Ann Example", bio: "Techno India University", company: null, location: null, websiteUrl: null, createdAt: "2024-01-01T00:00:00Z", followers: { totalCount: 0 }, socialAccounts: { nodes: [] }, repositories: { totalCount: 0, nodes: [] }, contributionsCollection: { restrictedContributionsCount: 0, contributionCalendar: { totalContributions: 0, weeks: [] } }, organizations: { nodes: [] } };
    const lc = { user: { username: "ann", profile: { realName: "Ann Example", school: null, countryName: null, ranking: null }, githubUrl: null, linkedinUrl: null, submitStatsGlobal: { acSubmissionNum: [{ difficulty: "All", count: 5 }] } }, contest: null, recentAcTimestamps: [] };
    const person: PersonRaw = { key: "ann", sources: [], github: { user, prs: [], prTotal: 0, readmeLinks: { leetcode: [], linkedin: [] }, fetchedAt: "2026-12-20T00:00:00Z" }, leetcode: [{ username: "ann", foundIn: "guess", data: lc, fetchedAt: "2026-12-20T00:00:00Z" }] };
    const put = (data: string, ...p: string[]) => writeFileSync(c.at("data", ...p), data);
    mkdirSync(c.at("data", "history", "state"), { recursive: true });
    put(JSON.stringify([person]), "private", "people.json");
    put("- lc:some_user\n", "private", "suppress.yaml");
    put(JSON.stringify({ ann: [1, null], "lc-some-user": [null, 1] }), "history", "2026-12-20.json");
    put(JSON.stringify({ at: "", scoring: "1", people: { ann: {}, "lc-some-user": { solved: 90 } } }), "history", "state", "2026-12-20.json");
    const build = async () => {
      const p = Bun.spawn(["bun", "--preload", "./pretend.ts", "src/build.ts"], { cwd: c.at("pipeline"), env: { ...process.env, AT: String(Date.now()) }, stdout: "pipe", stderr: "pipe" });
      if (await p.exited) throw new Error(await new Response(p.stderr).text());
      return readFileSync(c.at("data", "private", "review.md"), "utf8");
    };
    expect(await build()).toContain("ann → ann");
    for (const f of [["2026-12-20.json"], ["state", "2026-12-20.json"]]) {
      const kept = readFileSync(c.at("data", "history", ...f), "utf8");
      expect(kept).toContain("ann");
      expect(kept).not.toContain("some-user");
    }
    put("leetcode:\n  ann: ann\n", "private", "manual.yaml");
    expect(await build()).not.toContain("ann → ann");
  } finally {
    rmSync(c.dir, { recursive: true, force: true });
  }
}, 30_000);
