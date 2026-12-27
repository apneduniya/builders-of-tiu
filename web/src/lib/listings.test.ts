import { expect, test } from "bun:test";
import { fixture } from "@pipeline/fixture";
import type { Entry } from "@pipeline/submitted";
import { listingsOf } from "./listings";
import { tagsOf, tilesOf } from "./project-tiles";
import type { Release } from "./release";

const { snapshot } = fixture(20, Date.parse("2026-12-20T06:00:00Z"));
const [riya, arjun] = snapshot.people.filter((p) => p.gh && p.github);
const entry = (o: object = {}): Entry =>
  ({
    repo: `${riya!.github}/snip`,
    person: riya!.id,
    name: "Snip",
    does: "Blocks ads and trackers",
    kind: "tools",
    tag: null,
    live: "https://snip.example.com/",
    about: null,
    demo: null,
    looking: [],
    shots: [],
    stars: 0,
    lang: "TypeScript",
    added: "2026-12-19T00:00:00Z",
    ...o,
  }) as Entry;
const list = (added: Entry[], projects: Release["projects"] = {}) =>
  listingsOf({ snapshot, projects, added });
const seen = (o: object) =>
  ({
    [`${riya!.github}/snip`]: {
      stack: ["nextjs"],
      shot: "a.webp",
      shotOf: "site",
      live: "https://snip.example.com/",
      demo: null,
      checkedAt: 1,
      ...o,
    },
  }) as unknown as Release["projects"];

test("an added project shows at once, before anything has looked at it", () => {
  expect(list([entry()])).toMatchObject([
    {
      page: `/u/${riya!.id}/p/snip`,
      title: "Snip",
      shots: [],
      project: { live: "https://snip.example.com/", stack: ["typescript"] },
    },
  ]);
  expect(
    tilesOf({ snapshot, projects: {}, added: [entry()] })[0]!.shot,
  ).toBeNull();
});

test("then with its picture, or its maker's own", () => {
  const asked = "https://snip.example.com/";
  expect(list([entry()], seen({ asked }))[0]!.shots).toEqual([
    "/projects/a.webp",
  ]);
  const own = entry({ shots: ["riya-abcdefgh12345678.webp"] });
  expect(list([own], seen({ asked }))[0]!.shots).toEqual([
    "/uploads/riya-abcdefgh12345678.webp",
  ]);
});

test("what was found at its address wins, but only for this address", () => {
  const closed = seen({ asked: "https://snip.example.com/", live: null });
  expect(list([entry()], closed)[0]!.project.live).toBeNull();
  expect(tilesOf({ snapshot, projects: closed, added: [entry()] })).toEqual([]);
  // looked at before its maker gave this address: not a word about it
  const before = list([entry()], seen({ live: null }))[0]!;
  expect(before.project.live).toBe("https://snip.example.com/");
  expect(before.shots).toEqual([]);
});

test("taken down, by someone unknown, or two with one name", () => {
  expect(list([{ repo: "x/snip", person: riya!.id, off: true }])).toEqual([]);
  expect(list([entry({ person: "nobody" })])).toEqual([]);
  const both = list([
    entry({ repo: "club/snip" }),
    entry(),
    entry({ person: arjun!.id, repo: `${arjun!.github}/snip` }),
  ]);
  expect(new Set(both.map((l) => l.page)).size).toBe(3);
});

test("a new project leads the gallery for a week, then takes its place", () => {
  const all = [
    entry({ repo: "a/starred", stars: 90, added: "2026-11-01T00:00:00Z" }),
    entry({ repo: "a/old", added: "2026-11-01T00:00:00Z" }),
    entry({ repo: "a/new" }),
  ];
  expect(
    tilesOf({ snapshot, projects: {}, added: all }).map((t) =>
      t.page.split("/").at(-1),
    ),
  ).toEqual(["new", "starred", "old"]);
});

test("one the pipeline put up, until its maker says otherwise", () => {
  const intro = { kind: "games", does: "A small game" };
  const repo = riya!.gh!.repos[0]!;
  const full = `${riya!.github}/${repo.name}`;
  const projects = {
    [full]: { ...Object.values(seen({}))[0]!, about: "A game.", intro },
  } as Release["projects"];
  expect(list([], projects)).toMatchObject([{ full, ...intro, tag: null }]);
  expect(list([{ repo: full, person: riya!.id, off: true }], projects)).toEqual(
    [],
  );
  expect(list([entry({ repo: full })], projects)).toMatchObject([
    { kind: "tools", does: "Blocks ads and trackers" },
  ]);
});

test("tags: most used first, and one of their own however they spell it", () => {
  const all = [
    entry({ repo: "a/1", kind: "other", tag: "Campus life" }),
    entry({ repo: "a/2", kind: "other", tag: "campus life" }),
    entry({ repo: "a/3", kind: "fun" }),
    entry({ repo: "a/4" }),
  ];
  expect(
    tagsOf(tilesOf({ snapshot, projects: {}, added: all })).map((t) => [
      t.kind,
      t.n,
    ]),
  ).toEqual([
    ["other", 2],
    ["tools", 1],
    ["fun", 1],
  ]);
});
