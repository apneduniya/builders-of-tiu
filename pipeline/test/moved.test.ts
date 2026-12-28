import { afterEach, beforeEach, describe, expect, setSystemTime, spyOn, test } from "bun:test";
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkLine, fetchGitHub, type PersonRaw } from "../src/fetch";
import { paths } from "../src/lib/paths";
import { checkKept, type LastFetch } from "../src/sources/github";
import { FakeGitHub, iso } from "./fake-github";

// After a push only the repos that moved are asked about (fetch.ts). Whatever happened, the result must be what asking about
// everything gives, so every test here does both and compares.
process.env.GITHUB_TOKEN ??= "test";
type Raw = NonNullable<PersonRaw["github"]>;
const LOGIN = "moved-test";
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const START = Date.parse("2026-12-20T12:00:00Z");
const real = { fetch: globalThis.fetch, setTimeout: globalThis.setTimeout, timeout: AbortSignal.timeout };
const logs = join(paths.pushes, `${LOGIN}.json`);
let gh: FakeGitHub;
let quiet: ReturnType<typeof spyOn>;

beforeEach(() => {
  setSystemTime(START);
  quiet = spyOn(console, "error").mockImplementation(() => {});
  globalThis.setTimeout = ((f: () => void) => real.setTimeout(f, 0)) as typeof setTimeout; // no real waiting between tries
  gh = new FakeGitHub(LOGIN);
  globalThis.fetch = gh.fetch as typeof fetch;
  gh.add("api", 2);
  gh.add("site", 5, 4);
  gh.add("notes", 30, 2);
  gh.add("busy", 1, 130); // more commits than are read of one repo
  gh.get("api").stars = 4;
  gh.get("site").stars = 2;
});
afterEach(() => {
  Object.assign(globalThis, { fetch: real.fetch, setTimeout: real.setTimeout });
  AbortSignal.timeout = real.timeout;
  quiet.mockRestore();
  setSystemTime();
  rmSync(logs, { force: true });
});

const wait = (ms: number) => setSystemTime(Date.now() + ms);
/** Without the times it was made. */
const plain = (g: Raw) => {
  const { fetchedAt, fullAt, activity, ...rest } = structuredClone(g);
  return { ...rest, activity: activity && { ...activity, fetchedAt: "" } };
};
/** Only what moved, held against everything asked anew. */
async function again(last: Raw) {
  const kept = JSON.stringify(last);
  gh.forget();
  const got = await fetchGitHub(LOGIN, last);
  const asked = structuredClone(gh.asked);
  for (const names of [asked.counted, asked.read]) names.sort();
  expect(JSON.stringify(last)).toBe(kept); // what we had isn't touched: it is still what gets saved when this fails
  rmSync(logs, { force: true });
  expect(plain(got)).toEqual(plain(await fetchGitHub(LOGIN)));
  return { got, asked };
}
const everything = () => gh.repos.map((r) => r.name).sort();

describe("only the repos that moved are asked about", () => {
  test("nothing pushed: no repo is read again", async () => {
    const last = await fetchGitHub(LOGIN);
    wait(HOUR);
    const { asked, got } = await again(last);
    expect([asked.counted, asked.read, asked.sampled]).toEqual([[], [], []]);
    expect(got.fullAt).toBe(last.fullAt); // this was no full fetch
    expect(got.fetchedAt).not.toBe(last.fetchedAt);
  });

  for (const names of [["api"], ["api", "notes"], ["api", "busy", "notes", "site"]])
    test(`${names.length} of 4 pushed`, async () => {
      const last = await fetchGitHub(LOGIN);
      wait(HOUR);
      for (const n of names) gh.push(n);
      const { asked } = await again(last);
      expect([asked.counted, asked.read]).toEqual([names, names]);
    });

  test("what changes without a push is still seen: stars, a description, the profile, a merged PR", async () => {
    const last = await fetchGitHub(LOGIN);
    wait(HOUR);
    Object.assign(gh.get("site"), { stars: 9, description: "New words" });
    gh.bio = "Something else";
    gh.prs++;
    const { asked, got } = await again(last);
    expect([asked.counted, asked.read, asked.sampled]).toEqual([[], [], ["site"]]);
    expect([got.prTotal, got.user.bio]).toEqual([4, "Something else"]);
  });

  const changes: [string, string[], () => void][] = [
    ["renamed", ["renamed"], () => void (gh.get("site").name = "renamed")],
    ["deleted", [], () => void (gh.repos = gh.repos.filter((r) => r.name !== "site"))],
    ["new", ["fresh"], () => void gh.add("fresh", 0, 1)],
    ["given away", [], () => void (gh.get("site").owner = "someone-else")],
    ["taken over from someone", ["theirs"], () => void gh.add("theirs", 40)],
    ["private now", [], () => void (gh.get("site").isPrivate = true)],
    ["force-pushed", ["busy"], () => { const r = gh.get("busy"); r.commits.splice(0, 50); r.pushedAt = iso(Date.now()); }],
    ["deleted and made again, with the same last push", ["site"], () => { const { pushedAt } = gh.get("site"); gh.repos = gh.repos.filter((r) => r.name !== "site"); Object.assign(gh.add("site", 9, 1), { pushedAt }); }],
  ];
  for (const [what, counted, change] of changes)
    test(`a repo that is ${what}`, async () => {
      const last = await fetchGitHub(LOGIN);
      wait(HOUR);
      change();
      expect((await again(last)).asked.counted).toEqual(counted);
    });

  test("days that fall out of the year are taken off without a push", async () => {
    // its first commit is inside the 366 days now, and outside them 20 hours later
    const old = gh.add("old", 100, 1);
    old.commits.push({ oid: "first", at: iso(START - 366 * DAY + 10 * HOUR), lines: 40 });
    const last = await fetchGitHub(LOGIN);
    wait(20 * HOUR);
    const { asked } = await again(last);
    expect([asked.counted, asked.read]).toEqual([[], ["old"]]);
  });

  test("320 repos and 300 merged PRs: one push is one repo read, not 320", async () => {
    for (let i = 0; i < 316; i++) gh.add(`r${i}`, 20 + i / 2, 1);
    gh.prs = 300;
    const last = await fetchGitHub(LOGIN);
    const questions = (kinds: string[]) => kinds.filter((k) => k !== "push log").length; // those are kept on disk between fetches
    const full = questions(gh.asked.kinds);
    wait(HOUR);
    gh.push("r7");
    const { asked } = await again(last);
    expect([asked.counted, asked.read]).toEqual([["r7"], ["r7"]]);
    // 4 pages of repos, 6 of PRs, and one each for profile, days, README, count, languages and commits
    expect([full, questions(asked.kinds)]).toEqual([57, 16]);
  });
});

describe("what isn't sure is asked again", () => {
  test("a repo GitHub couldn't count or read last time, though nobody pushed to it", async () => {
    gh.heavy.add("site");
    const last = await fetchGitHub(LOGIN);
    expect(last.user.repositories.nodes.find((r) => r.name === "site")!.defaultBranchRef).toBeNull();
    wait(HOUR);
    const still = await again(last);
    gh.heavy.clear();
    const { asked, got } = await again(still.got);
    expect([asked.counted, asked.read]).toEqual([["site"], ["site"]]);
    expect(got.user.repositories.nodes.find((r) => r.name === "site")!.defaultBranchRef?.target?.history?.totalCount).toBe(4);
  });

  test("a repo whose push log GitHub didn't give", async () => {
    gh.before = (kind) => (kind === "push log" ? new Response("", { status: 502 }) : undefined);
    const last = await fetchGitHub(LOGIN);
    gh.before = () => {};
    wait(HOUR);
    const { asked } = await again(last);
    expect(asked.kinds).toContain("push log");
    expect(asked.read).toEqual(["busy"]);
  });

  test("a push while we are asking isn't lost", async () => {
    const last = await fetchGitHub(LOGIN);
    wait(HOUR);
    gh.push("api");
    // the lists are read, and before the commits are, someone pushes again
    let times = 0;
    gh.before = (kind) => void ((kind === "counts" || kind === "commits") && !times++ && gh.push("site", Date.now() + 1000));
    const during = await fetchGitHub(LOGIN, last);
    expect(times).toBeGreaterThan(0);
    gh.before = () => {};
    wait(HOUR);
    expect((await again(during)).asked.read).toContain("site");
  });

  test("a push long before the last fetch that our list of repos didn't have yet", async () => {
    const last = await fetchGitHub(LOGIN);
    last.user.repositories.nodes.find((r) => r.name === "site")!.pushedAt = iso(START - 9 * DAY); // read before GitHub made us wait
    wait(HOUR);
    expect((await again(last)).asked.counted).toEqual(["site"]);
  });

  test("a repo pushed to just before the last fetch: GitHub may not have been done with it", async () => {
    gh.push("api", START - MINUTE);
    const last = await fetchGitHub(LOGIN);
    gh.get("api").language = "Rust"; // worked out after the push, and the time of the push stays the same
    wait(HOUR);
    const { asked, got } = await again(last);
    expect([asked.counted, asked.read]).toEqual([["api"], ["api"]]);
    wait(HOUR);
    const later = (await again(got)).asked;
    expect([later.counted, later.read]).toEqual([[], []]);
  });
});

describe("everything is asked again", () => {
  const odd: [string, (g: any) => unknown][] = [
    ["it is from before this was kept", (g) => { delete g.fullAt; for (const r of g.activity.repos) delete r.seen; }],
    ["the last full fetch is over a day old", (g) => (g.fullAt = iso(START - 25 * HOUR))],
    ["the last full fetch is in the future", (g) => (g.fullAt = iso(START + 9 * DAY))],
    ["its time can't be read", (g) => (g.fullAt = "yesterday")],
    ["there is no activity", (g) => delete g.activity],
    ["the activity has no time", (g) => delete g.activity.fetchedAt],
    ["a repo has no days", (g) => delete g.activity.repos[0].days],
    ["a share of stars is no number", (g) => (g.activity.starRate.api = null)],
    ["a repo has no languages", (g) => delete g.user.repositories.nodes[0].languages],
    ["there are no repos", (g) => delete g.user.repositories],
  ];
  for (const [what, spoil] of odd)
    test(`when ${what}`, async () => {
      const last = await fetchGitHub(LOGIN);
      spoil(last);
      wait(HOUR);
      const { asked, got } = await again(last);
      expect(asked.counted).toEqual(everything());
      expect(asked.read).toEqual(everything());
      expect(got.fullAt).toBe(got.fetchedAt);
    });

  test("without the last fetch, and when the name belongs to another account now", async () => {
    const last = await fetchGitHub(LOGIN);
    expect(gh.asked.counted.sort()).toEqual(everything());
    wait(HOUR);
    gh.id = "U2";
    for (const r of gh.repos) r.commits.splice(1);
    const { got, asked } = await again(last);
    expect(got.user.id).toBe("U2");
    expect(asked.counted).toEqual(everything());
    expect(got.fullAt).toBe(got.fetchedAt);
  });

  test("private work and picked repos in the last fetch are not carried along", async () => {
    const last = await fetchGitHub(LOGIN);
    last.activity!.verifiedPrivateWeeks = ["2026-12-14"];
    last.pinned = [last.user.repositories.nodes[0]!];
    wait(HOUR);
    const { got } = await again(last); // both are put in later, from the claim (fetch.ts, build.ts)
    expect([got.pinned, got.activity!.verifiedPrivateWeeks]).toEqual([undefined, undefined]);
  });
});

describe("a full fetch checks what a short one would have kept", () => {
  /** Fetched in full, then something happens without a push, then in full again. */
  async function check(change: () => void = () => {}) {
    const last = await fetchGitHub(LOGIN);
    wait(HOUR);
    change();
    return checkKept(last as LastFetch, (await fetchGitHub(LOGIN)) as LastFetch);
  }
  test("all right: every repo nobody pushed to is counted, and nothing is wrong", async () => {
    expect(await check()).toEqual({ repos: 4, wrong: [] });
    expect(await check(() => gh.push("api"))).toEqual({ repos: 3, wrong: [] });
  });

  const silent: [string, string[], () => void][] = [
    ["another count", ["commits", "languages"], () => void gh.get("site").commits.push({ oid: "found", at: iso(START - 400 * DAY), lines: 40 })],
    ["other languages", ["languages"], () => void (gh.get("site").language = "Rust")],
    ["days that no longer count", ["days", "excluded", "passRate"], () => gh.get("notes").commits.forEach((c) => (c.lines = 1))],
  ];
  for (const [what, wrong, change] of silent)
    test(`${what} without a push is wrong, by the name of the field`, async () => {
      expect(await check(change)).toEqual({ repos: 4, wrong });
    });

  test("what is known to change without a push is no mistake", async () => {
    // another default branch, and stars from an account that has repos of its own by now
    expect(await check(() => Object.assign(gh.get("site"), { branch: "dev", commits: gh.get("site").commits.slice(2) }))).toEqual({ repos: 3, wrong: [] });
    const last = await fetchGitHub(LOGIN);
    last.activity!.starRate.api = 0.1;
    wait(HOUR);
    expect(checkKept(last as LastFetch, (await fetchGitHub(LOGIN)) as LastFetch).wrong).toEqual([]);
  });
  test("a repo GitHub couldn't count, before or now, says nothing", async () => {
    expect(await check(() => gh.heavy.add("site"))).toEqual({ repos: 3, wrong: [] });
    expect(await check(() => gh.heavy.clear())).toEqual({ repos: 3, wrong: [] });
  });

  test("the watcher's log gets numbers and fields, never whose", () => {
    expect(checkLine([])).toBeNull();
    expect(checkLine([{ repos: 0, wrong: [] }])).toBeNull();
    expect(checkLine([{ repos: 4, wrong: [] }, { repos: 8, wrong: [] }])).toBe("check: repos 12, people 2, all as kept");
    expect(checkLine([{ repos: 4, wrong: ["commits", "days"] }, { repos: 8, wrong: ["commits"] }, { repos: 1, wrong: [] }])).toBe("check: repos 13, people 3, NOT as kept: commits 2, days 1 (people 2)");
  });
});

describe("when GitHub doesn't answer", () => {
  test("a 502 to every first question of a kind changes nothing", async () => {
    const last = await fetchGitHub(LOGIN);
    wait(HOUR);
    gh.push("api");
    const tried = new Set(["readme"]); // asked for once, then it is empty, as in a full fetch
    gh.before = (kind) => (tried.has(kind) ? undefined : (tried.add(kind), new Response("<html>502</html>", { status: 502 })));
    expect((await again(last)).asked.counted).toEqual(["api"]);
  });

  test("one question that never answers is given up on and asked again", async () => {
    const last = await fetchGitHub(LOGIN);
    wait(HOUR);
    gh.push("api");
    AbortSignal.timeout = () => real.timeout.call(AbortSignal, 20); // instead of a minute
    let stuck = 0;
    const answer = gh.fetch;
    globalThis.fetch = ((url: string, init: RequestInit) =>
      String(init?.body).includes("nodes(ids") && !stuck++ ? new Promise((_, no) => init.signal!.addEventListener("abort", () => no(new Error("timed out")))) : answer(url, init)) as typeof fetch;
    expect((await again(last)).asked.counted).toEqual(["api"]);
    expect(stuck).toBeGreaterThan(1);
  });

  test("a connection that drops halfway leaves what we had, or an answer without the days, never a mix", async () => {
    const last = await fetchGitHub(LOGIN);
    const kept = JSON.stringify(last);
    wait(HOUR);
    gh.push("api");
    gh.get("site").stars++;
    gh.forget();
    const whole = plain(await fetchGitHub(LOGIN, last));
    const all = gh.asked.kinds.length;
    let threw = 0;
    for (let n = 0; n < all; n++) {
      let asked = 0;
      gh.before = () => {
        if (asked++ >= n) throw new Error("dropped");
      };
      const got = await fetchGitHub(LOGIN, last).catch(() => null);
      expect(JSON.stringify(last)).toBe(kept);
      if (!got) threw++;
      // as with a full fetch: without the days the score falls back (score.ts), a count that failed is null, no README is ""
      else {
        const moved = got.user.repositories.nodes.find((r) => r.name === "api")!;
        expect(got.activity === undefined || JSON.stringify(plain(got).activity) === JSON.stringify(whole.activity)).toBe(true);
        expect([null, 4]).toContain(moved.defaultBranchRef?.target?.history?.totalCount ?? null);
        gh.before = () => {};
        expect((await again(got)).asked.counted).toContain("api"); // and next time it is whole again
      }
    }
    expect(threw).toBeGreaterThan(all / 2);
  });
});

describe("fetch.ts as the watcher runs it", () => {
  /** A copy of the pipeline with a data folder of its own, so nothing here touches real data. */
  function copy() {
    const dir = mkdtempSync(join(tmpdir(), "tiu-moved-"));
    const at = (...p: string[]) => join(dir, ...p);
    mkdirSync(at("data", "private"), { recursive: true });
    cpSync(join(import.meta.dir, "..", "src"), at("pipeline", "src"), { recursive: true });
    symlinkSync(join(import.meta.dir, "..", "node_modules"), at("pipeline", "node_modules"));
    cpSync(join(import.meta.dir, "fake-github.ts"), at("pipeline", "fake-github.ts"));
    // two people on the same made-up GitHub, one repo of each pushed to; what was asked goes to asked.json
    writeFileSync(at("pipeline", "pretend.ts"), `import { FakeGitHub } from "./fake-github";
      const people = Object.fromEntries(["ann", "ben"].map((l) => { const g = new FakeGitHub(l); g.id = "U_" + l; for (const [n, ago] of [["one", 3], ["two", 40], ["far", 60]]) g.add(n, ago, 3, 1, Number(process.env.AT)); if (process.env.PUSHED) { g.push("one", Date.now() - 1000); g.get("far").owner = "elsewhere"; } return [l, g]; }));
      globalThis.fetch = (async (u, i) => {
        if (String(u).includes("leetcode.com")) return Response.json({ data: { matchedUser: null } });
        if (process.env.HANG && String(i?.body).includes("nodes(ids")) { console.log("hanging"); await new Promise(() => {}); }
        const l = ["ann", "ben"].find((x) => (String(u) + String(i?.body)).includes(x)) ?? "ann";
        return people[l].fetch(u, i);
      });
      process.on("exit", () => require("node:fs").writeFileSync("asked.json", JSON.stringify(Object.fromEntries(Object.entries(people).map(([l, g]) => [l, g.asked.counted.sort()])))));`);
    writeFileSync(at("data", "private", "candidates.json"), JSON.stringify([{ github: "ann", sources: [] }, { github: "ben", sources: [] }]));
    const AT = String(Date.now());
    const start = (env: Record<string, string>) => Bun.spawn(["bun", "--preload", "./pretend.ts", "src/fetch.ts"], { cwd: at("pipeline"), env: { ...process.env, GITHUB_TOKEN: "x", FETCH_ALL: "1", MOVED: "", ONLY: "", AT, ...env }, stdout: "pipe", stderr: "pipe" });
    const people = () => readFileSync(at("data", "private", "people.json"), "utf8");
    return { dir, at, start, people, asked: () => JSON.parse(readFileSync(at("pipeline", "asked.json"), "utf8")) };
  }

  test("who moved is asked about what moved, the others in full, and a fetch stopped halfway saves nothing", async () => {
    setSystemTime();
    const c = copy();
    try {
      expect(await c.start({}).exited).toBe(0);
      expect(c.asked()).toEqual({ ann: ["far", "one", "two"], ben: ["far", "one", "two"] });
      const before = c.people();

      const stopped = c.start({ PUSHED: "1", HANG: "1", ONLY: "ann,ben", MOVED: "ann,ben" });
      for await (const line of stopped.stdout) if (new TextDecoder().decode(line).includes("hanging")) break;
      stopped.kill();
      await stopped.exited;
      expect(c.people()).toBe(before);
      expect(readdirSync(c.at("data", "private")).filter((f) => f.endsWith(".tmp"))).toEqual([]);

      // Ann picked a repo that isn't among theirs any more: it is asked for by name, as always
      const claim = { github_id: "U_ann", person_id: "ann", login: "ann", class_of: null, dept: null, linkedin: null, leetcode: null, leetcode_verified_at: null, hidden: 0, claimed_at: "2026-12-18T10:00:00Z", pins: '["far"]' };
      writeFileSync(c.at("data", "private", "claims.json"), JSON.stringify({ exportedAt: "", claims: [claim], joins: [] }));
      const run = c.start({ PUSHED: "1", ONLY: "ann,ben", MOVED: "ann" });
      expect(await run.exited).toBe(0);
      // Ben is fetched in full, and one of their two repos wasn't pushed to
      expect((await new Response(run.stdout).text()).split("\n")).toContain("check: repos 1, people 1, all as kept");
      expect(c.asked()).toEqual({ ann: ["far", "one"], ben: ["one", "two"] });
      const [was, now] = [before, c.people()].map((s) => (JSON.parse(s) as PersonRaw[]).map((p) => p.github!));
      expect(now![0]!.fullAt).toBe(was![0]!.fullAt!);
      expect(now![1]!.fullAt).not.toBe(was![1]!.fullAt!);
      expect(now![0]!.pinned!.map((r) => r.name)).toEqual(["far"]);
      expect(now![0]!.user.repositories.nodes.map((r) => [r.name, r.defaultBranchRef?.target?.history?.totalCount])).toEqual(now![1]!.user.repositories.nodes.map((r) => [r.name, r.defaultBranchRef?.target?.history?.totalCount]));
    } finally {
      rmSync(c.dir, { recursive: true, force: true });
    }
  }, 60_000);
});
