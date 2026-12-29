import { afterEach, describe, expect, spyOn, test } from "bun:test";
import { known, type Known, longestAgo, lookAtGitHub, lookInParts, markOf, movedOnGitHub, movedOnLeetCode, whoseTurn } from "../src/changes";
import type { PersonRaw } from "../src/fetch";
import { type Asked, Pace, trouble } from "../src/pace";

const look = (pushedAt: string | null, prs = 1, stars = [3]) =>
  markOf({ id: "U1", pullRequests: { totalCount: prs }, top: { nodes: stars.map((stargazerCount) => ({ stargazerCount })) }, repositories: { totalCount: 5, nodes: pushedAt ? [{ pushedAt }] : [] } });
const alice: Known = { key: "alice", id: "U1", fetchedAt: "2026-12-25T10:00:00Z", leetcode: [{ username: "Alice_LC", total: 40 }] };
const seen = (m: ReturnType<typeof look>) => new Map([["U1", m]]);

describe("who did something", () => {
  test("a push, a merged PR or a star since the last look", () => {
    const before = { U1: look("2026-12-25T09:00:00Z").mark };
    expect(movedOnGitHub([alice], seen(look("2026-12-25T09:00:00Z")), before)).toEqual([]);
    expect(movedOnGitHub([alice], seen(look("2026-12-25T11:00:00Z")), before)).toEqual(["alice"]);
    expect(movedOnGitHub([alice], seen(look("2026-12-25T09:00:00Z", 2)), before)).toEqual(["alice"]);
    expect(movedOnGitHub([alice], seen(look("2026-12-25T09:00:00Z", 1, [4])), before)).toEqual(["alice"]);
  });
  test("on the first look, only a push after we last fetched them", () => {
    expect(movedOnGitHub([alice], seen(look("2026-12-25T09:59:59Z")), {})).toEqual([]);
    expect(movedOnGitHub([alice], seen(look("2026-12-25T10:00:01Z")), {})).toEqual(["alice"]);
    expect(movedOnGitHub([alice], seen(look(null)), {})).toEqual([]);
  });
  test("someone GitHub didn't answer for hasn't moved", () => {
    expect(movedOnGitHub([alice], new Map(), { U1: "x" })).toEqual([]);
  });
  test("LeetCode by its solved count, whatever the case of the name; no answer is no change", () => {
    expect(movedOnLeetCode([alice], new Map([["alice_lc", 41]]))).toEqual(["alice"]);
    expect(movedOnLeetCode([alice], new Map([["alice_lc", 40]]))).toEqual([]);
    expect(movedOnLeetCode([alice], new Map())).toEqual([]);
  });
  test("the longest unasked come first, and nobody recent", () => {
    const at = (key: string, fetchedAt: string | null): Known => ({ ...alice, key, fetchedAt });
    const now = Date.parse("2026-12-25T12:00:00Z");
    const all = [at("new", "2026-12-25T11:30:00Z"), at("old", "2026-12-24T00:00:00Z"), at("never", null), at("older", "2026-12-20T00:00:00Z")];
    expect(longestAgo(all, 2, 3_600_000, now)).toEqual(["never", "older"]);
    expect(longestAgo(all, 9, 3_600_000, now)).toEqual(["never", "older", "old"]);
  });
  test("someone on LeetCode only takes their turn too: a contest rating comes without a solved problem", () => {
    const now = Date.parse("2026-12-25T12:00:00Z");
    const only = (key: string): Known => ({ key, id: null, fetchedAt: "2026-12-20T00:00:00Z", leetcode: [] });
    expect(longestAgo([alice, only("lc:cy"), only("gone")], 9, 3_600_000, now)).toEqual(["lc:cy", "alice"]);
  });
  test("a guessed LeetCode account is looked at once it links back, not when it is someone else's", () => {
    const guess = (githubUrl: string | null) => ({ key: "ann", sources: [], github: { user: { id: "U1", login: "ann", name: "Ann" }, readmeLinks: { leetcode: [], linkedin: [] } },
      leetcode: [{ username: "ann", foundIn: "guess", fetchedAt: "", data: { user: { username: "ann", githubUrl, linkedinUrl: null, profile: { realName: null }, submitStatsGlobal: { acSubmissionNum: [{ difficulty: "All", count: 5 }] } } } }] }) as unknown as PersonRaw;
    expect(known([guess("https://github.com/ann"), guess(null)]).map((k) => k.leetcode)).toEqual([[{ username: "ann", total: 5 }], []]);
  });
  test("someone who pushes all day is still asked about in full in their turn", () => {
    const now = Date.parse("2026-12-25T12:00:00Z");
    const pushes: Known = { ...alice, fetchedAt: "2026-12-25T11:59:00Z", fullAt: "2026-12-25T03:00:00Z" };
    expect(longestAgo([pushes], 6, 5 * 3_600_000, now)).toEqual(["alice"]);
    expect(longestAgo([{ ...pushes, fullAt: "2026-12-25T11:00:00Z" }], 6, 5 * 3_600_000, now)).toEqual([]);
  });
});

describe("whose turn it is", () => {
  const ids = Array.from({ length: 832 }, (_, i) => `U${i}`);
  const day = (n: number) => new Date(Date.parse("2026-01-01") + n * 86_400_000).toISOString();
  const marks = Object.fromEntries(ids.map((id, i) => [id, `${day(i % 300)} 1 5 3`]));

  test("everyone within two looks, the 50 who pushed last in both, and one question more than asking everyone at once", () => {
    const asked = new Map<string, number>();
    const [a, b] = [whoseTurn(ids, marks, asked, 2, 1), whoseTurn(ids, marks, asked, 2, 2)];
    expect(new Set([...a, ...b]).size).toBe(832);
    expect(a.slice(-50)).toEqual(b.slice(-50));
    expect(a.slice(-50).every((id) => ids.every((x) => a.includes(x) || marks[x]!.slice(0, 24) <= marks[id]!.slice(0, 24)))).toBe(true);
    expect(Math.ceil(a.length / 50) + Math.ceil(b.length / 50)).toBe(Math.ceil(832 / 50) + 1);
    expect(new Set(a).size).toBe(a.length);
  });

  test("nobody misses a turn while others push, join or leave", () => {
    const asked = new Map<string, number>();
    const now = { ...marks };
    let here = [...ids];
    const seen = new Map(here.map((id) => [id, 0]));
    for (let look = 1; look <= 60; look++) {
      for (const id of whoseTurn(here, now, asked, 2, look)) seen.set(id, look);
      if (look > 1) expect(here.filter((id) => look - (seen.get(id) ?? look) > 1)).toEqual([]);
      for (let k = 0; k < 9; k++) now[here[(look * 131 + k * 17) % here.length]!] = `${day(400 + look)} 1 5 3`;
      if (look % 5 === 0) here = [...here.slice(1), `new${look}`];
    }
  });

  test("people GitHub never answers for don't take the turns of others", () => {
    const asked = new Map<string, number>();
    whoseTurn(ids, marks, asked, 2, 1); // no answer for anyone: no marks, but it was their turn
    whoseTurn(ids, marks, asked, 2, 2);
    expect(asked.size).toBe(832);
  });

  test("a handful of people, or nobody yet", () => {
    expect(whoseTurn(["U1", "U2"], {}, new Map(), 2)).toEqual(["U1", "U2"]);
    expect(whoseTurn([], {}, new Map(), 2)).toEqual([]);
  });
});

describe("a small look at GitHub", () => {
  const real = { fetch: globalThis.fetch, sleep: globalThis.setTimeout, token: process.env.GITHUB_TOKEN };
  afterEach(() => {
    globalThis.fetch = real.fetch;
    globalThis.setTimeout = real.sleep;
    if (real.token === undefined) delete process.env.GITHUB_TOKEN;
    else process.env.GITHUB_TOKEN = real.token;
  });
  const ids = Array.from({ length: 450 }, (_, i) => `U${i}`);
  const node = (id: string) => ({ id, pullRequests: { totalCount: 1 }, top: { nodes: [] }, repositories: { totalCount: 1, nodes: [{ pushedAt: "2026-12-25T10:00:00Z" }] } });
  /** A made-up GitHub. `answer` returns something else than people, or nothing. Waits between tries take no time. */
  async function look(answer: (some: string[], n: number) => Response | Promise<Response | undefined> | undefined, pace = new Pace(Date.now, false)) {
    process.env.GITHUB_TOKEN = "x";
    globalThis.setTimeout = ((f: () => void) => real.sleep(f, 0)) as unknown as typeof setTimeout;
    const questions: string[][] = [];
    globalThis.fetch = (async (_: string, init: RequestInit) => {
      const some = (JSON.parse(init.body as string) as { variables: { ids: string[] } }).variables.ids;
      questions.push(some);
      return (await answer(some, questions.length)) ?? Response.json({ data: { nodes: some.map(node) } });
    }) as unknown as typeof fetch;
    const got = new Set<string>();
    await lookInParts(ids, (some) => some.forEach((_, id) => got.add(id)), pace, 7_000);
    return { got, questions, pace };
  }

  test("one question at a time, evenly apart, and each part is handed over before the next is asked for", async () => {
    process.env.GITHUB_TOKEN = "x";
    // a clock of its own: a question takes 4 s, and a wait as long as it says
    let now = 0;
    const clock = spyOn(Date, "now").mockImplementation(() => now);
    globalThis.setTimeout = ((f: () => void, ms = 0) => ((now += ms), real.sleep(f, 0))) as unknown as typeof setTimeout;
    const at: number[] = [];
    let handed = 0;
    let under = 0;
    globalThis.fetch = (async (_: string, init: RequestInit) => {
      const some = (JSON.parse(init.body as string) as { variables: { ids: string[] } }).variables.ids;
      expect([++under, handed]).toEqual([1, at.length]);
      at.push(now);
      await Bun.sleep(1);
      now += 4_000;
      under--;
      return Response.json({ data: { nodes: some.map(node) } });
    }) as unknown as typeof fetch;
    try {
      await lookInParts(ids, () => handed++, new Pace(() => now, false), 7_000);
    } finally {
      clock.mockRestore();
    }
    expect(at).toEqual([0, 7, 14, 21, 28, 35, 42, 49, 56].map((x) => x * 1_000));
    expect(handed).toBe(9);
    expect(now).toBe(63_000); // and the last one's share, so the next look doesn't follow at once
  });
  test("a question that fails is asked again in halves, so an account GitHub chokes on costs 25 people a turn, not 50", async () => {
    const { got, questions } = await look((some) => (some.includes("U3") ? new Response("", { status: 502 }) : undefined));
    expect(questions.length).toBe(11);
    expect(questions.map((q) => q.length).sort((a, b) => a - b).slice(0, 3)).toEqual([25, 25, 50]);
    expect(got.size).toBe(425);
    expect(got.has("U25")).toBe(true);
  });
  test("a refusal ends it: nothing is asked again, and nothing more", async () => {
    for (const no of [() => new Response("", { status: 403 }), () => new Response("", { status: 429, headers: { "retry-after": "60" } }), () => Response.json({ errors: [{ message: "slow down", type: "RATE_LIMITED" }] })]) {
      const { questions, got, pace } = await look((_, n) => (n === 2 ? no() : undefined));
      expect(questions.length).toBe(2);
      expect(got.size).toBe(50);
      expect(pace.small).toBe(false);
    }
  });
  test("when GitHub answers nothing, it stops after a few instead of asking twice as much", async () => {
    const { questions, pace } = await look(() => new Response("", { status: 502 }));
    expect(questions.length).toBe(4);
    expect(pace.small).toBe(false);
  });
  test("a look at everyone says which question was refused, not which ones were on their way then", async () => {
    process.env.GITHUB_TOKEN = "x";
    globalThis.setTimeout = ((f: () => void) => real.sleep(f, 0)) as unknown as typeof setTimeout;
    let n = 0;
    globalThis.fetch = (async (_: string, init: RequestInit) => {
      const some = (JSON.parse(init.body as string) as { variables: { ids: string[] } }).variables.ids;
      return ++n === 2 ? new Response("", { status: 403 }) : Response.json({ data: { nodes: some.map(node) } });
    }) as unknown as typeof fetch;
    const asked: Asked[] = [];
    const got = await lookAtGitHub(ids, (q) => asked.push(q));
    expect(got.size).toBe(450); // asked again after the wait
    expect(trouble(asked)).toBe("1 refused, of 9 questions to GitHub");
  });
});
