import { describe, expect, test } from "bun:test";
import { buildFeed } from "../src/feed";
import { changes, type DayState, type PersonState, type StateDay } from "../src/feed-state";
import type { Snapshot } from "../src/schema";

const day = (date: string, people: Record<string, PersonState>, scoring = "0.4"): StateDay => ({
  date,
  state: { at: `${date}T00:30:00.000Z`, scoring, people } as DayState,
});
const kinds = (c: ReturnType<typeof changes>) =>
  c.map((x) => (x.kind === "level" ? `${x.person} ${x.board} ${x.level}` : x.kind === "stars" ? `${x.person} ${x.repo} ${x.value}` : `${x.person} ${x.metric} ${x.value}`));

describe("changes between days", () => {
  test("a level up, the first time only", () => {
    const days = [
      day("2026-12-01", { a: { gl: "starting" } }),
      day("2026-12-02", { a: { gl: "builder" } }),
      day("2026-12-03", { a: { gl: "starting" } }),
      day("2026-12-04", { a: { gl: "builder" } }), // back up: not new
      day("2026-12-05", { a: { gl: "strong" } }),
    ];
    expect(kinds(changes(days, "2026-11-01"))).toEqual(["a github builder", "a github strong"]);
  });

  test("being newly listed is not a level up; nor is a scoring change", () => {
    const days = [
      day("2026-12-01", { a: { gl: "starting" } }),
      day("2026-12-02", { a: { gl: "starting" }, b: { gl: "top" } }),
      day("2026-12-03", { a: { gl: "builder" }, b: { gl: "top" } }, "0.5"),
    ];
    expect(changes(days, "2026-11-01")).toEqual([]);
  });

  test("many level ups on one day read as a rule change and are skipped", () => {
    const before: Record<string, PersonState> = {};
    const after: Record<string, PersonState> = {};
    for (let i = 0; i < 40; i++) {
      before[`p${i}`] = { gl: "starting" };
      after[`p${i}`] = { gl: i < 10 ? "builder" : "starting" };
    }
    expect(changes([day("2026-12-01", before), day("2026-12-02", after)], "2026-11-01")).toEqual([]);
  });

  test("LeetCode: the highest solved mark crossed, a first hard, a rating mark", () => {
    const days = [
      day("2026-12-01", { a: { ll: "builder", solved: 90, hard: 0, rating: 1450 } }),
      day("2026-12-02", { a: { ll: "builder", solved: 260, hard: 2, rating: 1520 } }),
      day("2026-12-03", { a: { ll: "builder", solved: 240, hard: 2, rating: 1490 } }),
      day("2026-12-04", { a: { ll: "builder", solved: 255, hard: 2, rating: 1510 } }), // dips and returns: nothing new
    ];
    expect(kinds(changes(days, "2026-11-01"))).toEqual(["a solved 250", "a hard 1", "a rating 1500"]);
    // linked today: an old rating isn't news, a first one on an account we knew is
    const linked = [day("2026-12-01", { a: { gl: "builder" } }), day("2026-12-02", { a: { gl: "builder", ll: "strong", solved: 600, hard: 40, rating: 1850 } })];
    expect(changes(linked, "2026-11-01")).toEqual([]);
    const first = [day("2026-12-01", { a: { ll: "strong", solved: 600, hard: 40, rating: null } }), day("2026-12-02", { a: { ll: "strong", solved: 600, hard: 40, rating: 1520 } })];
    expect(kinds(changes(first, "2026-11-01"))).toEqual(["a rating 1500"]);
  });

  test("stars: a mark crossed on a repo tracked the day before; a newly tracked repo says nothing", () => {
    const days = [
      day("2026-12-01", { a: { stars: { "a/x": 8 } } }),
      day("2026-12-02", { a: { stars: { "a/x": 11, "a/y": 60 } } }),
    ];
    expect(kinds(changes(days, "2026-11-01"))).toEqual(["a a/x 10"]);
  });

  test("only days from `since` produce changes, but earlier days still count as reached", () => {
    const days = [
      day("2026-10-01", { a: { gl: "starting" } }),
      day("2026-10-02", { a: { gl: "builder" } }),
      day("2026-12-01", { a: { gl: "starting" } }),
      day("2026-12-02", { a: { gl: "builder" } }),
    ];
    expect(changes(days, "2026-11-01")).toEqual([]);
  });
});

test("buildFeed turns changes into events for listed people, with links", () => {
  const snap = { people: [{ id: "a", ghId: "U_a", leetcode: "alice", gh: { rank: 1 } }] } as unknown as Snapshot;
  const days = [
    day("2026-12-20", { a: { gl: "starting", ll: "builder", solved: 95, hard: 1, rating: null, stars: { "alice/x": 9 } }, z: { gl: "starting" } }),
    day("2026-12-21", { a: { gl: "builder", ll: "builder", solved: 101, hard: 1, rating: null, stars: { "alice/x": 10 } }, z: { gl: "builder" } }),
  ];
  const f = buildFeed([], snap, null, Date.parse("2026-12-22T00:30:00Z"), days);
  expect(f.events.map((e) => [e.kind, e.level ?? e.metric ?? e.repo, e.value ?? null, e.url])).toEqual([
    ["level", "builder", null, null],
    ["leetcode", "solved", 100, "https://leetcode.com/u/alice/"],
  ]);
  // at most two per person per day: the stars event is third, so it is left out
  expect(f.events.every((e) => e.person === "a" && e.date === "2026-12-21")).toBe(true);
});

test("a first keeps the time it was first seen, however often today is looked at again", () => {
  const snap = { people: [{ id: "a", ghId: "U_a", leetcode: "alice", gh: { rank: 1 } }] } as unknown as Snapshot;
  const look = (time: string, last: ReturnType<typeof buildFeed> | null) => {
    const days = [day("2026-12-20", { a: { gl: "starting", solved: 95 } }), day("2026-12-21", { a: { gl: "builder", solved: 101 } })];
    days[1]!.state.at = `2026-12-21T${time}Z`; // today's state is written again on every look
    return buildFeed([], snap, null, Date.parse(`2026-12-21T${time}Z`), days, last);
  };
  const one = look("09:00:00.000", null);
  const two = look("09:01:00.000", one);
  const three = look("20:30:00.000", two); // past midnight in India: still an event of the day it was seen
  expect(one.events).toHaveLength(2);
  expect(two.events).toEqual(one.events);
  expect(three.events).toEqual(one.events);
});

test("with more firsts in a day than are shown, the same ones stay, however often today is looked at again", () => {
  const snap = { people: [{ id: "a", ghId: "U_a", leetcode: "alice", gh: { rank: 1 } }] } as unknown as Snapshot;
  let last: ReturnType<typeof buildFeed> | null = null;
  const seen = [0, 3, 6, 9, 12].map((min) => {
    const time = `2026-12-21T09:${String(min).padStart(2, "0")}:00.000Z`;
    const days = [day("2026-12-20", { a: { ll: "starting", solved: 95, hard: 0 } }), day("2026-12-21", { a: { ll: "builder", solved: 101, hard: 1 } })];
    days[1]!.state.at = time;
    last = buildFeed([], snap, null, Date.parse(time), days, last);
    return last.events;
  });
  expect(seen[0]).toHaveLength(2);
  for (const events of seen) expect(events).toEqual(seen[0]!);
});
