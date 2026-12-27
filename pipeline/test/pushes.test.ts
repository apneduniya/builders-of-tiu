import { afterEach, describe, expect, test } from "bun:test";
import { githubActive } from "../src/active";
import { type CommitMeta, classifyRepo, provenDays } from "../src/activity";
import { countsAt, type Push, type PushLog } from "../src/pushes";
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
  const at = (day: string, i: number | null, shas: string[], l: PushLog | null) => countsAt(`${day}T10:00:00Z`, i, shas, l).slice(0, 10);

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
  });
  test("where GitHub's log doesn't reach, the written date stands", () => {
    expect(at("2026-05-04", 0, ["a"], null)).toBe("2026-05-04");
    expect(at("2026-05-04", 0, ["a"], log([]))).toBe("2026-05-04");
    expect(at("2026-05-04", 0, ["a"], log([push("2026-08-02", "a")], false))).toBe("2026-05-04");
  });
});

describe("what a false date could also have filled", () => {
  test("the contribution graph's weeks: only days with something else on them", () => {
    const cal = [{ date: "2026-01-21", contributionCount: 1 }, { date: "2026-01-22", contributionCount: 3 }, { date: "2026-01-23", contributionCount: 0 }];
    const repos = [{ days: [], excluded: {}, passRate: 1, late: ["2026-01-21", "2026-01-22"] }];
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
