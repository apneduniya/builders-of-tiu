import { afterEach, describe, expect, test } from "bun:test";
import { type Known, longestAgo, lookInParts, markOf, movedOnGitHub, movedOnLeetCode, whoseTurn } from "../src/changes";
import { Pace } from "../src/pace";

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
    const asked = await lookInParts(ids, (some) => some.forEach((_, id) => got.add(id)), pace);
    return { got, asked, questions, pace };
  }

  test("hands over each part as it comes", async () => {
    let first = () => {};
    const others = new Promise<void>((go) => (first = go));
    let handed = 0;
    process.env.GITHUB_TOKEN = "x";
    globalThis.fetch = (async (_: string, init: RequestInit) => {
      const some = (JSON.parse(init.body as string) as { variables: { ids: string[] } }).variables.ids;
      // the first part answers only once the others have been handed over
      if (some[0] === "U0") await others;
      return Response.json({ data: { nodes: some.map(node) } });
    }) as unknown as typeof fetch;
    await lookInParts(ids, () => ++handed === 8 && first(), new Pace(Date.now, false));
    expect(handed).toBe(9);
  });
  test("a question that fails is asked again in halves, so an account GitHub chokes on costs 25 people a turn, not 50", async () => {
    const { got, asked, questions } = await look((some) => (some.includes("U3") ? new Response("", { status: 502 }) : undefined));
    expect(asked).toBe(11);
    expect(questions.map((q) => q.length).sort((a, b) => a - b).slice(0, 3)).toEqual([25, 25, 50]);
    expect(got.size).toBe(425);
    expect(got.has("U25")).toBe(true);
  });
  test("a refusal ends it: nothing is asked again, and nothing more", async () => {
    for (const no of [() => new Response("", { status: 403 }), () => new Response("", { status: 429, headers: { "retry-after": "60" } }), () => Response.json({ errors: [{ message: "slow down", type: "RATE_LIMITED" }] })]) {
      const { questions, got, pace } = await look((_, n) => (n === 2 ? no() : undefined));
      expect(questions.length).toBeLessThanOrEqual(4); // those already on their way
      expect(got.size).toBe((questions.length - 1) * 50);
      expect(pace.small).toBe(false);
    }
  });
  test("when GitHub answers nothing, it stops after a few instead of asking twice as much", async () => {
    const { questions, pace } = await look(() => new Response("", { status: 502 }));
    expect(questions.length).toBeLessThanOrEqual(6);
    expect(pace.small).toBe(false);
  });
});
