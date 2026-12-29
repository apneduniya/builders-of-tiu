import { afterEach, describe, expect, test } from "bun:test";
import { githubActive } from "../src/active";
import { type CommitMeta, classifyRepo, provenDays } from "../src/activity";
import { countsFrom, type Push, type PushLog } from "../src/pushes";
import { lastOwnCommit } from "../src/score";
import { fetchPushLog, type Repo } from "../src/sources/github";

process.env.GITHUB_TOKEN ??= "test";
const realFetch = globalThis.fetch;
const realTimeout = globalThis.setTimeout;
afterEach(() => {
  globalThis.fetch = realFetch;
  globalThis.setTimeout = realTimeout;
});

const push = (at: string, after: string, o: Partial<Push> = {}): Push => ({ at: `${at}T12:00:00Z`, by: "own", before: "x", after, ...o });
/** newest first, like GitHub's */
const log = (pushes: Push[], whole = true): PushLog => ({ pushes, whole });
const commit = (day: string, oid: string): CommitMeta => ({
  oid, authoredDate: `${day}T10:00:00Z`, committedDate: `${day}T10:00:00Z`, author: { date: `${day}T15:30:00+05:30` }, additions: 20, deletions: 3, message: `work on ${oid}`, committer: null,
});

describe("when a commit counts", () => {
  const at = (day: string, i: number | null, shas: string[], l: PushLog | null) => countsFrom(shas, l)(`${day}T10:00:00Z`, i).slice(0, 10);

  test("pushed within 14 days: the date written in it", () => {
    expect(at("2026-05-04", 0, ["a"], log([push("2026-05-04", "a")]))).toBe("2026-05-04");
    expect(at("2026-05-04", 0, ["a"], log([push("2026-05-17", "a")]))).toBe("2026-05-04");
  });
  test("pushed later than that: the day it was pushed", () => {
    expect(at("2026-05-04", 0, ["a"], log([push("2026-05-19", "a")]))).toBe("2026-05-19");
  });
  test("a year of commits pushed in one afternoon all count that day", () => {
    const shas = ["dec", "sep", "jun", "jan"];
    // the first try, with today's date, was replaced by the backdated ones
    const l = log([push("2026-12-27", "dec"), push("2026-12-27", "replaced"), push("2025-11-26", "older")]);
    const a = classifyRepo([commit("2026-12-27", "dec"), commit("2026-09-14", "sep"), commit("2026-06-24", "jun"), commit("2026-01-21", "jan")], { isProfile: false, repoCreatedAt: "2025-02-17T00:00:00Z", log: l });
    expect(a.days).toEqual(["2026-12-27"]);
    expect(a.late).toEqual(["2026-01-21", "2026-06-24", "2026-09-14"]);
    expect(a.moved).toBe(3);
    expect(at("2026-06-24", 2, shas, l)).toBe("2026-12-27");
  });
  test("dated in the future: the day it was pushed", () => {
    expect(at("2027-03-01", 0, ["a"], log([push("2026-12-27", "a")]))).toBe("2026-12-27");
  });
  test("a branch rewritten later keeps its dates, because pushes were made at the time", () => {
    const l = log([push("2026-12-01", "new2"), push("2026-05-05", "old2"), push("2026-03-02", "old1")]);
    expect(at("2026-05-04", 0, ["new2", "new1"], l)).toBe("2026-05-04");
    expect(at("2026-03-01", 1, ["new2", "new1"], l)).toBe("2026-03-01");
  });
  test("someone else's pushes don't vouch for a commit that came in later", () => {
    const l = log([push("2026-12-27", "mine"), push("2026-05-06", "theirs", { by: "other" })]);
    expect(at("2026-05-04", 0, ["mine"], l)).toBe("2026-12-27");
  });
  test("a teammate brings the work in: their push is when it arrived", () => {
    const l = log([push("2026-06-20", "theirs2", { by: "other" }), push("2026-05-06", "theirs1", { by: "other" }), push("2026-01-01", "first")]);
    expect(at("2026-05-04", 0, ["mine"], l)).toBe("2026-05-04");
    expect(at("2026-05-25", 0, ["mine"], l)).toBe("2026-06-20");
  });
  test("a scheduled job's push brings its own commits in on time, but doesn't vouch for the person's", () => {
    const l = log([push("2026-12-27", "mine"), push("2026-05-05", "daily", { by: "bot" }), push("2026-05-04", "daily0", { by: "bot" })]);
    expect(at("2026-05-04", 1, ["mine", "daily"], l)).toBe("2026-05-04");
    expect(at("2026-05-04", 0, ["mine"], l)).toBe("2026-12-27");
    expect(at("2026-05-04", null, [], l)).toBe("2026-12-27"); // its place isn't known
  });
  test("where GitHub's log doesn't reach, the written date stands", () => {
    expect(at("2026-05-04", 0, ["a"], null)).toBe("2026-05-04");
    expect(at("2026-05-04", 0, ["a"], log([]))).toBe("2026-05-04");
    expect(at("2026-05-04", 0, ["a"], log([push("2026-08-02", "a")], false))).toBe("2026-05-04");
  });
  test("a repo's log is read once, not again for each commit", () => {
    let read = 0;
    const pushes = Array.from({ length: 500 }, (_, n): Push => ({ ...push("2026-05-04", `p${n}`), get at() { read++; return "2026-05-04T12:00:00Z"; } }));
    const commits = Array.from({ length: 100 }, (_, n) => commit("2026-01-21", `c${n}`));
    const a = classifyRepo(commits, { isProfile: false, repoCreatedAt: "2025-02-17T00:00:00Z", log: log(pushes) });
    expect(a.moved).toBe(100);
    expect(read).toBeLessThan(1_000);
  });
  test("searching the log gives what going through it push by push gives, whatever the log looks like", () => {
    const DAY = 86_400_000;
    /** The rules one after another, reading the whole log for every question. */
    const plain = (written: string, i: number | null, shas: string[], { pushes, whole }: PushLog) => {
      const t = Date.parse(written);
      const soon = (p: Push) => Date.parse(p.at) >= t - DAY && Date.parse(p.at) <= t + 14 * DAY;
      if (!pushes.length || pushes.some((p) => p.by === "own" && soon(p))) return written;
      const upwards = [...pushes].reverse();
      const left = (p: Push) => i !== null && shas.includes(p.after) && shas.lastIndexOf(p.after) <= i;
      const since = (p: Push) => Date.parse(p.at) >= t - DAY;
      const came = upwards.find(left) ?? upwards.find((p) => p.by !== "bot" && since(p)) ?? upwards.find(since) ?? pushes[0]!;
      return soon(came) || (came === upwards[0] && !whole) ? written : came.at;
    };
    let seed = 7;
    const random = (n: number) => (seed = (seed * 48_271) % 2_147_483_647) % n;
    // whole days, so that dates repeat and fall exactly on the first and the last day that is soon enough
    const day = (n: number) => new Date(Date.parse("2026-12-27T12:00:00Z") - n * DAY).toISOString();
    let moved = 0;
    for (let round = 0; round < 3_000; round++) {
      const shas = Array.from({ length: random(10) }, (_, n) => `s${n}`);
      if (shas.length > 2 && !random(4)) shas[1] = shas[2]!;
      const ago = Array.from({ length: random(14) }, () => random(120));
      if (random(4)) ago.sort((a, b) => a - b); // newest first, and now and then in no order
      const pushes = ago.map((n): Push => ({ at: day(n), by: (["own", "other", "bot"] as const)[random(3)]!, before: "", after: random(2) ? `s${random(12)}` : "gone" }));
      const l = log(pushes, !!random(2));
      const search = countsFrom(shas, l);
      for (let q = 0; q < 8; q++) {
        const [written, i] = [day(random(150) - 10), shas.length && random(5) ? random(shas.length) : null];
        const expected = plain(written, i, shas, l);
        if (expected !== written) moved++;
        if (search(written, i) !== expected) throw new Error(JSON.stringify({ written, i, shas, l, expected, got: search(written, i) }));
      }
    }
    expect(moved).toBeGreaterThan(3_000);
  });
});

describe("what a false date could also have filled", () => {
  test("the contribution graph's weeks: only days with something else on them", () => {
    const cal = [{ date: "2026-01-21", contributionCount: 2 }, { date: "2026-01-22", contributionCount: 3 }, { date: "2026-01-23", contributionCount: 0 }];
    const repos = [{ days: [], excluded: {}, passRate: 1, late: ["2026-01-21", "2026-01-21", "2026-01-22"] }];
    expect(provenDays(cal, repos)).toEqual(["2026-01-22"]);
    expect(provenDays(cal)).toEqual(["2026-01-21", "2026-01-22"]);
  });
  test("a rank: three weeks written into one push are not three active weeks", () => {
    const now = Date.parse("2026-12-27T12:00:00Z");
    const days = ["2026-11-10", "2026-12-01", "2026-12-26"].map((date) => ({ date, contributionCount: 1 }));
    const gh = (late?: string[]) =>
      ({ user: { contributionsCollection: { contributionCalendar: { weeks: [{ contributionDays: days }] } } }, activity: { repos: [{ repo: "a/b", days: [], excluded: {}, passRate: 1, late }] } }) as unknown as Parameters<typeof githubActive>[0];
    expect(githubActive(gh(), now)).toBe(true);
    expect(githubActive(gh(["2026-11-10", "2026-12-01"]), now)).toBe(false);
  });
  test("a project's age: a commit from the future is as old as the last push", () => {
    const r = (committedDate: string) => ({ createdAt: "2025-01-01T00:00:00Z", pushedAt: "2026-02-01T00:00:00Z", defaultBranchRef: { target: { history: { totalCount: 1, nodes: [{ committedDate }] } } } }) as unknown as Repo;
    expect(lastOwnCommit(r("2030-01-01T00:00:00Z"))).toBe("2026-02-01T00:00:00Z");
    expect(lastOwnCommit(r("2026-01-15T00:00:00Z"))).toBe("2026-01-15T00:00:00Z");
  });
});

describe("GitHub's push log", () => {
  const entry = (timestamp: string, login: string, o: Record<string, string> = {}) => ({ timestamp, activity_type: "push", ref: "refs/heads/main", before: "b", after: `at-${timestamp}`, actor: { login }, ...o });
  const serve = (pages: unknown[][], status = 200) => {
    let n = 0;
    globalThis.setTimeout = ((f: () => void) => realTimeout(f, 0)) as typeof setTimeout;
    globalThis.fetch = (async () => {
      const body = pages[n++];
      if (status !== 200) return new Response("", { status });
      return Response.json(body, { headers: n < pages.length ? { link: '<https://api.github.com/next>; rel="next"' } : {} });
    }) as unknown as typeof fetch;
    return () => n;
  };
  const now = Date.parse("2026-12-27T00:00:00Z");
  const app = (createdAt: string) => ({ nameWithOwner: "alice/app", createdAt, pushedAt: "2026-12-20T00:00:00Z", main: "main" });

  test("every page is read, and who pushed is kept", async () => {
    serve([
      [entry("2026-12-20T00:00:00Z", "Alice"), entry("2026-12-19T00:00:00Z", "github-actions[bot]")],
      [entry("2026-12-02T00:00:00Z", "bob", { activity_type: "pr_merge" }), entry("2026-12-02T00:00:00Z", "alice", { activity_type: "branch_deletion" }), entry("2026-12-01T00:00:00Z", "bob")],
    ]);
    const l = await fetchPushLog(app("2026-12-01T00:00:00Z"), "alice", now);
    expect(l!.pushes.map((p) => [p.at.slice(0, 10), p.by])).toEqual([["2026-12-20", "own"], ["2026-12-19", "bot"], ["2026-12-02", "own"], ["2026-12-01", "other"]]);
    expect(l!.whole).toBe(true);
  });
  test("a log is whole from the push that made the main branch, however long the repo stood empty", async () => {
    const zero = "0".repeat(40);
    serve([[entry("2026-08-02T00:00:00Z", "alice", { activity_type: "branch_creation", before: zero })]]);
    expect((await fetchPushLog(app("2025-11-27T00:00:00Z"), "alice", now))!.whole).toBe(true);
    serve([[entry("2026-08-02T00:00:00Z", "alice", { activity_type: "branch_creation", before: zero, ref: "refs/heads/idea" })]]);
    expect((await fetchPushLog(app("2025-11-27T00:00:00Z"), "alice", now))!.whole).toBe(false);
    serve([[entry("2026-08-02T00:00:00Z", "alice")]]);
    expect((await fetchPushLog(app("2025-11-27T00:00:00Z"), "alice", now))!.whole).toBe(false);
  });
  test("after a new push only what is new is read", async () => {
    serve([[entry("2026-12-10T00:00:00Z", "alice"), entry("2026-12-01T00:00:00Z", "alice")]]);
    const old = await fetchPushLog(app("2026-12-01T00:00:00Z"), "alice", now);
    const asked = serve([[entry("2026-12-20T00:00:00Z", "alice"), entry("2026-12-10T00:00:00Z", "alice")], [entry("2026-12-01T00:00:00Z", "alice")]]);
    const l = await fetchPushLog(app("2026-12-01T00:00:00Z"), "alice", now, old);
    expect(l!.pushes.map((p) => p.at.slice(0, 10))).toEqual(["2026-12-20", "2026-12-10", "2026-12-01"]);
    expect(l!.whole).toBe(true);
    expect(asked()).toBe(1);
  });
  test("a repo that is gone has none, and no answer is an error", async () => {
    serve([[]], 404);
    expect(await fetchPushLog(app("2026-01-01T00:00:00Z"), "alice", now)).toBeNull();
    const asked = serve([[], [], []], 502);
    await expect(fetchPushLog(app("2026-01-01T00:00:00Z"), "alice", now)).rejects.toThrow("push log 502");
    expect(asked()).toBe(3);
  });
});
