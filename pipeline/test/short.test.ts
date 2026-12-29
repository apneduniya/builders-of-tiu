import { afterEach, beforeEach, describe, expect, setSystemTime, spyOn, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fetchChecked, fetchGitHub, type PersonRaw } from "../src/fetch";
import { paths } from "../src/lib/paths";
import { EVERY, FAILED, FIRST, ShortFetches, TOO_MANY } from "../src/short";
import type { LastFetch } from "../src/sources/github";
import { FakeGitHub, iso } from "./fake-github";
import { copy } from "./fetch-copy";

// Short fetches (fetch.ts) look after themselves: a mistake is put right at once, and whoever it happened to, or everyone, is
// fetched in full again without anyone doing anything.
process.env.GITHUB_TOKEN ??= "test";
type Raw = NonNullable<PersonRaw["github"]>;
const LOGIN = "short-test";
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const START = Date.parse("2026-12-20T12:00:00Z");
const real = { fetch: globalThis.fetch, setTimeout: globalThis.setTimeout };
const wait = (ms: number) => setSystemTime(Date.now() + ms);

const dir = mkdtempSync(join(tmpdir(), "tiu-short-"));
const file = join(dir, "short-fetch.json");
/** As a new run of fetch.ts reads it. */
const load = async () => Object.assign(await ShortFetches.load(Date.now, file), { lag: 0, patience: 5_000 });
/** Some days after a deploy, when few are checked: the next one isn't. */
async function later() {
  const s = await load();
  Object.assign(s.s, { since: iso(Date.now() - 5 * DAY), fetches: 1001 });
  return s;
}

beforeEach(() => setSystemTime(START));
afterEach(() => {
  setSystemTime();
  rmSync(file, { recursive: true, force: true });
});
process.on("exit", () => rmSync(dir, { recursive: true, force: true }));

describe("one person", () => {
  let gh: FakeGitHub;
  let quiet: ReturnType<typeof spyOn>;
  let last: Raw;
  let short: Awaited<ReturnType<typeof load>>;
  const logs = join(paths.pushes, `${LOGIN}.json`);

  beforeEach(async () => {
    quiet = spyOn(console, "error").mockImplementation(() => {});
    globalThis.setTimeout = ((f: () => void) => real.setTimeout(f, 0)) as typeof setTimeout; // no real waiting between tries
    gh = new FakeGitHub(LOGIN);
    globalThis.fetch = gh.fetch as typeof fetch;
    gh.add("api", 2);
    gh.add("site", 5, 4);
    gh.add("notes", 30, 2);
    last = await fetchGitHub(LOGIN);
    wait(HOUR);
    short = await load();
  });
  afterEach(() => {
    Object.assign(globalThis, real);
    quiet.mockRestore();
    rmSync(logs, { force: true });
  });
  const names = (g: Raw) => g.user.repositories.nodes.map((r) => r.name).sort();
  const commits = (g: Raw, name: string) => g.user.repositories.nodes.find((r) => r.name === name)?.defaultBranchRef?.target?.history?.totalCount;
  const isFull = (g: Raw) => g.fullAt === g.fetchedAt;
  const fetched = (from: Raw = last) => fetchChecked(LOGIN, LOGIN, from, true, short);

  describe("a README that can't be read", () => {
    const links = (g: Raw) => [g.readmeLinks.leetcode, g.readmeLinks.linkedin.length, g.readme?.includes("2027")];
    const before = [["short_lc"], 1, true];
    const down = (answer: () => Response) => (gh.before = (kind) => (kind === "readme" ? answer() : undefined));
    beforeEach(async () => {
      // the links are past what is kept of the text
      gh.readme = `B.Tech, class of 2027\n${"I build things. ".repeat(300)}\nhttps://leetcode.com/u/short_lc https://www.linkedin.com/in/short-test-1`;
      last = await fetchGitHub(LOGIN);
      expect(links(last)).toEqual(before);
      wait(HOUR);
      quiet.mockClear();
    });
    test("is kept as it was, in a full fetch and in a short one", async () => {
      const answers = [() => new Response("slow down", { status: 429 }), () => { throw new Error("timed out"); }];
      for (const answer of answers) {
        down(answer);
        for (const moved of [true, false]) expect(links(await fetchChecked(LOGIN, LOGIN, last, moved, short))).toEqual(before);
      }
      expect(quiet.mock.calls.flat()).toContain(`readme ${LOGIN}: couldn't be read, kept as it was`);
    });
    test("is asked for once more first", async () => {
      let n = 0;
      gh.before = (kind) => (kind === "readme" && !n++ ? new Response("", { status: 503 }) : undefined);
      gh.readme = "https://leetcode.com/u/new_lc";
      expect(links(await fetchGitHub(LOGIN, undefined, last))).toEqual([["new_lc"], 0, false]);
    });
    test("isn't one that was deleted, nor someone else's", async () => {
      gh.readme = "";
      expect(links(await fetched())).toEqual([[], 0, false]);
      down(() => new Response("", { status: 500 }));
      expect(links(await fetchGitHub(LOGIN, undefined, { ...last, user: { ...last.user, id: "U_before" } }))).toEqual([[], 0, false]);
    });
  });

  test("nothing wrong: the full answer is used, and it says so in one line", async () => {
    gh.push("api");
    const got = await fetched();
    expect([isFull(got), commits(got, "api")]).toEqual([true, 4]);
    expect(short.lines()).toEqual(["check: 1 right"]);
    expect([short.allowed(LOGIN), short.s.wrong]).toEqual([true, {}]);
  });

  test("one that isn't checked asks nothing more", async () => {
    short = await later();
    gh.push("api");
    gh.forget();
    const got = await fetched();
    expect([isFull(got), gh.asked.counted, short.lines()]).toEqual([false, ["api"], []]);
  });

  /** What the short fetch's list doesn't show, by how it is found out. */
  const missed: [string, string, () => void, (g: Raw) => void][] = [
    ["a new repo", "repos", () => gh.add("fresh", 0.02), (g) => expect(names(g)).toEqual(["api", "fresh", "notes", "site"])],
    ["a renamed repo", "repos", () => void (gh.get("site").name = "website"), (g) => expect(names(g)).toEqual(["api", "notes", "website"])],
    ["a deleted repo", "repos", () => void (gh.repos = gh.repos.filter((r) => r.name !== "site")), (g) => expect(names(g)).toEqual(["api", "notes"])],
    ["a push", "pushedAt, languages, commits", () => gh.push("site"), (g) => expect(commits(g, "site")).toBe(5)],
    ["a force push", "pushedAt, languages, commits", () => void Object.assign(gh.get("site"), { commits: gh.get("site").commits.slice(2), pushedAt: iso(Date.now()) }), (g) => expect(commits(g, "site")).toBe(2)],
  ];
  for (const [what, fields, change, right] of missed)
    test(`${what} it missed is there at once, and they are fetched in full for a week`, async () => {
      gh.stale = structuredClone(gh.repos);
      change();
      const got = await fetched();
      right(got);
      expect(short.lines()).toHaveLength(1);
      const line = short.lines()[0]!;
      expect(line).toStartWith("check: SHORT FETCH WRONG for 1 of 1 (");
      expect(line).not.toContain(LOGIN);
      expect(line.match(/\((.*?)\)/)![1]!.split(", ").sort()).toEqual(fields.split(", ").sort());
      await short.save();

      short = await load(); // a restart
      expect([short.allowed(LOGIN), short.allowed("someone else")]).toEqual([false, true]);
      gh.forget();
      const next = await fetched(got);
      right(next);
      expect([isFull(next), gh.asked.kinds.includes("profile")]).toEqual([true, false]);

      // short again after a week, and that one is checked, whatever the count says
      wait(7 * DAY);
      last = await fetchGitHub(LOGIN);
      wait(HOUR);
      gh.stale = undefined;
      Object.assign(short.s, { since: iso(Date.now() - 5 * DAY), fetches: 1001 });
      gh.forget();
      expect(isFull(await fetched())).toBe(true);
      expect(gh.asked.kinds).toContain("profile"); // only a short one asks for it on its own
      expect([short.lines(), short.s.wrong]).toEqual([["check: 1 right"], {}]);
    });

  test("days that were kept and aren't right", async () => {
    last.activity!.repos.find((r) => r.repo.endsWith("/site"))!.days = ["2026-01-01"];
    const got = await fetched();
    expect(got.activity!.repos.find((r) => r.repo.endsWith("/site"))!.days).toHaveLength(4);
    expect(short.lines()[0]).toContain("WRONG for 1 of 1 (days)");
  });

  test("days of a repo pushed to just before are held against the full ones too, but never kept", async () => {
    gh.push("api");
    short = await later();
    const got = await fetched();
    const api = got.activity!.repos.find((r) => r.repo.endsWith("/api"))!;
    expect(api.seen!.fresh).toBe(true);
    wait(HOUR);
    gh.forget();
    await fetched(got);
    expect(gh.asked.read).toEqual(["api"]);
  });

  test("a change between the two is GitHub's, not a mistake", async () => {
    let once = 0;
    gh.before = (kind) => void (kind === "everything" && !once++ && (gh.push("api"), gh.add("fresh", 0.02), gh.get("site").stars++));
    const got = await fetched();
    expect([commits(got, "api"), names(got)]).toEqual([4, ["api", "fresh", "notes", "site"]]);
    expect([short.lines(), short.allowed(LOGIN)]).toEqual([["check: 1 right"], true]);
  });

  test("a list that is some seconds behind isn't a mistake either", async () => {
    short.lag = 150;
    gh.stale = structuredClone(gh.repos);
    gh.push("site");
    gh.before = (kind) => void (kind === "everything" && real.setTimeout(() => (gh.stale = undefined), 20));
    expect(commits(await fetched(), "site")).toBe(5);
    expect(short.lines()).toEqual(["check: 1 right"]);
  });

  test("what GitHub has no answer for, or changes without a push, is no mistake", async () => {
    gh.heavy.add("site");
    gh.get("notes").branch = "dev";
    gh.get("notes").commits.pop();
    // its languages are held against each other all the same
    gh.get("notes").commits.push({ oid: "x", at: iso(START - 400 * DAY), lines: 1 });
    last.activity!.starRate.api = 0.1;
    const got = await fetched();
    expect(commits(got, "site")).toBeUndefined();
    expect(short.lines()).toEqual(["check: 1 right"]);
  });

  test("hours later: what a short one kept is held against the next full one", async () => {
    short = await later();
    const got = await fetched();
    gh.get("site").commits.push({ oid: "found", at: iso(START - 400 * DAY), lines: 40 }); // without a push
    wait(6 * HOUR);
    const next = await fetchChecked(LOGIN, LOGIN, got, false, short); // their turn
    expect(commits(next, "site")).toBe(5);
    expect(short.lines()[0]).toContain("WRONG for 1 of 1 (commits, languages)");
    expect(short.allowed(LOGIN)).toBe(false);
    // the one after that has no short one before it: nothing to check
    short = await later();
    wait(6 * HOUR);
    await fetchChecked(LOGIN, LOGIN, next, false, short);
    expect(short.lines()).toEqual([]);
  });

  describe("a check that fails", () => {
    const down = () => new Response("<html>502</html>", { status: 502 });
    const FULL = new Set(["id", "everything"]);
    const failures: [string, string, () => void][] = [
      ["GitHub doesn't answer the full one", "GitHub GraphQL failed after retries", () => (gh.before = (kind) => (FULL.has(kind) ? down() : undefined))],
      ["it takes too long", "took too long", () => {
        short.patience = 40;
        gh.before = (kind) => (FULL.has(kind) ? new Promise<Response>(() => {}) : undefined);
      }],
      ["the full one has no days", "no days of work", () => {
        let full = false;
        gh.before = (kind) => ((full ||= FULL.has(kind)), full && kind === "days" ? down() : undefined);
      }],
    ];
    for (const [what, why, fail] of failures)
      test(`${what}: the short answer is used, and the next one is checked instead`, async () => {
        gh.push("api");
        short = await later();
        short.s.fetches = 1050; // one that is checked
        fail();
        const got = await fetched();
        expect([isFull(got), commits(got, "api"), !!got.activity]).toEqual([false, 4, true]);
        expect(short.lines()).toEqual([`check: 1 failed (${why}), the next short fetch is checked instead`]);
        expect(short.allowed(LOGIN)).toBe(true);
        await short.save();

        short = await load();
        gh.before = () => {};
        expect(isFull(await fetched())).toBe(true);
        expect([short.lines(), short.s.failed]).toEqual([["check: 1 right"], []]);
        expect(isFull(await fetched())).toBe(false); // and then as before
      });

    test("the second look fails: the full answer is used, and nobody is blamed", async () => {
      gh.stale = structuredClone(gh.repos);
      gh.push("site");
      let profiles = 0;
      gh.before = (kind) => (kind === "profile" && ++profiles > 1 ? down() : undefined);
      const got = await fetched();
      expect([isFull(got), commits(got, "site")]).toEqual([true, 5]);
      expect([short.s.failed, short.s.wrong]).toEqual([[LOGIN], {}]);
    });

    test("the short one has no days: the full one is used", async () => {
      let n = 0;
      gh.before = (kind) => (kind === "days" && ++n <= 4 ? down() : undefined);
      const got = await fetched();
      expect([isFull(got), !!got.activity, short.s.failed]).toEqual([true, true, [LOGIN]]);
    });
  });
});

describe("everyone", () => {
  test("how many are checked: all of the first, then fewer, across restarts", async () => {
    const perDay = [0, 0, 0];
    let s = await load();
    for (let day = 0; day < 3; day++)
      for (let i = 0; i < 400; i++) {
        setSystemTime(START + day * DAY + i * (DAY / 400));
        if (s.due("a")) perDay[day]!++;
        if (i % 7 === 0) {
          await s.save();
          s = await load();
        }
        if (day === 0 && i < FIRST) expect(perDay[0]).toBe(i + 1);
      }
    expect(perDay).toEqual([FIRST + 400 / EVERY.firstDay - 1, 400 / EVERY.later, 400 / EVERY.later]);
  });

  test("new code is checked from the start again, and who it was wrong for stays", async () => {
    const s = await later();
    s.found("a", ["commits"], true);
    await s.save();
    writeFileSync(file, JSON.stringify({ ...s.s, code: "before the deploy" }));
    const now = await load();
    expect([now.s.fetches, now.allowed("a"), now.allowed("b"), now.due("b")]).toEqual([0, false, true, true]);
  });

  test("wrong for a few people within a week: everyone is fetched in full for a week, then it starts over", async () => {
    let s = await later();
    // one person can't do it, however often
    for (let i = 0; i < 20; i++) s.found("a", ["days"], false);
    expect(s.s.off).toBeUndefined();
    for (let i = 1; i < TOO_MANY; i++) {
      expect(s.allowed("z")).toBe(true);
      wait(2 * DAY);
      await s.save();
      s = await load();
      s.found(`person ${i}`, ["commits"], false);
    }
    expect(s.lines().at(-1)).toBe("check: SHORT FETCHES ARE OFF until 2026-12-31T12:00Z, wrong for 3 people within a week. Everyone is fetched in full (docs/OPERATIONS.md)");
    await s.save();
    writeFileSync(file, JSON.stringify({ ...s.s, code: "before the deploy" })); // a deploy doesn't turn them on again
    wait(7 * DAY - 1000);
    s = await load();
    expect([s.allowed("z"), s.off()!.startsWith("SHORT FETCHES ARE OFF"), s.lines()]).toEqual([false, true, []]); // said once
    wait(1000);
    s = await load();
    expect([s.allowed("z"), s.off(), s.s.fetches, s.due("z")]).toEqual([true, null, 0, true]);
  });

  test("three in three weeks isn't too many", async () => {
    const s = await later();
    for (const who of ["a", "b", "c", "d"]) {
      s.found(who, ["days"], false);
      wait(7 * DAY);
    }
    expect(s.s.off).toBeUndefined();
  });

  test("no check works: everyone is fetched in full for a day. One account that is too big for it doesn't do that", async () => {
    let s = await later();
    for (let i = 0; i < 20; i++) s.failed("huge", "took too long");
    expect(s.allowed("z")).toBe(true);
    s.found("b", [], true);
    for (let i = 0; i < FAILED; i++) {
      expect(s.allowed("z")).toBe(true);
      s.failed(`person ${i}`, "took too long");
      s.found("c", [], false); // the free check hours later doesn't show that the others work
    }
    expect([s.allowed("z"), s.lines().at(-1)!.includes("OFF until 2026-12-21T12:00Z, no check worked for 5 people in a row")]).toEqual([false, true]);
    await s.save();
    wait(DAY);
    s = await load();
    expect([s.allowed("z"), s.s.failed]).toEqual([true, []]);
  });

  /** Someone pushes every three hours, for 8 weeks, with a restart every day. `wrong` decides about each short fetch. */
  async function weeks(wrong: (n: number) => boolean) {
    let [switches, unnoticed, n, was] = [0, 0, 0, true];
    let s = await load();
    for (let run = 0; run < 56 * 8; run++) {
      setSystemTime(START + run * 3 * HOUR);
      if (run % 8 === 0) {
        await s.save();
        s = await load();
      }
      const on = !s.s.off;
      if (on !== was) switches++;
      was = on;
      const key = `person ${run % 61}`;
      if (s.allowed(key)) {
        const bad = wrong(n++);
        if (s.due(key)) s.found(key, bad ? ["commits"] : [], true);
        else if (bad) unnoticed++;
      }
    }
    return { switches, unnoticed, short: n };
  }
  test("nothing goes on and off: always wrong is tried once a week, and never shown", async () => {
    const { switches, unnoticed, short } = await weeks(() => true);
    // off after three, each put right at once, and on again at the first restart a week later: seven times in eight weeks
    expect({ switches, unnoticed, short }).toEqual({ switches: 13, unnoticed: 0, short: 7 * TOO_MANY });
  });
  test("and never wrong is never off", async () => {
    expect(await weeks(() => false)).toEqual({ switches: 0, unnoticed: 0, short: 56 * 8 });
  });

  test("a file that is odd or gone means everything is checked", async () => {
    const good = JSON.stringify((await later()).s);
    writeFileSync(file, good);
    expect((await load()).due("a")).toBe(false);
    for (const odd of ["", "null", "[]", good.slice(0, 40), good.replace("1001", '"many"'), good.replace(/"since":"[^"]+"/, '"since":"yesterday"')]) {
      writeFileSync(file, odd);
      const s = await load();
      expect([odd, s.allowed("a"), s.due("a"), s.s.fetches]).toEqual([odd, true, true, 1]);
    }
  });
});

describe("fetch.ts as the watcher runs it", () => {
  test("a mistake, a restart, a run stopped in the middle, a check that hangs, a file that can't be written", async () => {
    setSystemTime();
    const c = copy();
    const run = async (env: Record<string, string>) => {
      const p = c.start(env);
      const [out, code] = await Promise.all([new Response(p.stdout).text(), p.exited]);
      expect(code).toBe(0);
      return out.split("\n").filter((l) => l.startsWith("check: "));
    };
    const count = (key: string) => (JSON.parse(c.people()) as PersonRaw[]).find((p) => p.key === key)!.github!.user.repositories.nodes.find((r) => r.name === "one")!.defaultBranchRef!.target!.history!.totalCount;
    const all = ["one", "two"];
    try {
      expect(await run({})).toEqual([]);
      const first = [c.people(), c.short()];

      // stopped during the check: nothing is saved, not even that there was one, so the next run makes it
      const stopped = c.start({ PUSHED: "1", HANG: "{id repositories(", ONLY: "ann", MOVED: "ann" });
      for await (const line of stopped.stdout) if (new TextDecoder().decode(line).includes("hanging")) break;
      stopped.kill();
      await stopped.exited;
      expect([c.people(), c.short()]).toEqual(first);

      expect((await run({ PUSHED: "1", STALE: "1", ONLY: "ann,ben", MOVED: "ann" }))[0]).toMatch(/^check: SHORT FETCH WRONG for 1 of 1 \(.*commits.*repos\)/);
      expect([count("ann"), Object.keys(c.short().wrong)]).toEqual([4, ["ann"]]);

      // a new process remembers: Ann in full, Ben short, and that check never gets an answer
      const from = Date.now();
      expect(await run({ PUSHED: "1", HANG: "{id repositories(", ONLY: "ben", MOVED: "ben" })).toEqual(["check: 1 failed (took too long), the next short fetch is checked instead"]);
      expect(Date.now() - from).toBeLessThan(30_000); // not until GitHub gives up
      expect(c.short().failed).toEqual(["ben"]);
      expect(await run({ PUSHED: "1", STALE: "1", ONLY: "ann", MOVED: "ann" })).toEqual([]);
      expect([c.asked().ann, count("ann")]).toEqual([all, 4]);

      // Ben's turn: what the short one kept is right
      expect(await run({ PUSHED: "1", ONLY: "ben" })).toEqual(["check: 1 right"]);

      rmSync(c.state);
      mkdirSync(c.state);
      const lines = await run({ PUSHED: "1", ONLY: "ben", MOVED: "ben" });
      expect([lines.length, lines[0]!.startsWith("check: couldn't be written down ("), lines[1]]).toEqual([2, true, "check: 1 right"]);
      expect(count("ben")).toBe(4);
    } finally {
      rmSync(c.dir, { recursive: true, force: true });
    }
  }, 90_000);
});
