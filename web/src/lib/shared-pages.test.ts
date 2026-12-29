import { expect, mock, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fixture } from "@pipeline/fixture";
import type { Hackathon } from "@pipeline/hackathons";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { type Kept, sharedNews } from "../../scripts/kept";
import { hackathonOf, SHOWN, sharedStampsOf } from "./shared-pages";

const START = Date.parse("2026-12-20T06:00:00Z");
const HOUR = 3_600_000;
const at = (hours: number) => new Date(START + hours * HOUR).toISOString();
const hack = (slug: string, o: Partial<Hackathon>): Hackathon => ({
  slug,
  name: slug,
  starts: null,
  ends: null,
  applyBy: null,
  venue: "Hall",
  city: "Kolkata",
  team: [1, 4],
  nearby: false,
  ...o,
});
const { snapshot } = fixture(60, START);
type R = Parameters<typeof sharedStampsOf>[0];
/** The release made this many hours later, when nothing was found but the time. */
const release = (hours = 0, change: (r: R) => void = () => {}) => {
  const r: R = structuredClone({
    snapshot: { ...snapshot, generatedAt: at(hours) },
    hackathons: {
      schema: 1 as const,
      checkedAt: at(0),
      events: [
        hack("soon", { starts: at(30), ends: at(40), applyBy: at(10) }),
        hack("later", { starts: at(900), ends: at(920), applyBy: at(50) }),
        hack("undated", { applyBy: at(20) }),
      ],
    },
  });
  change(r);
  return r;
};
const changed = (a: R, b: R) => {
  const [was, now] = [sharedStampsOf(a), sharedStampsOf(b)];
  return Object.keys({ ...was, ...now })
    .filter((p) => was[p] !== now[p])
    .sort();
};
const HACKS = [
  "/hackathons/",
  "/hackathons/later/",
  "/hackathons/soon/",
  "/hackathons/undated/",
];

test("only a new time changes none of them; a new day the one that says which", () => {
  expect(changed(release(0), release(2))).toEqual([]);
  // midnight in India is 18:30 UTC
  expect(changed(release(12), release(13))).toEqual(["/coding-at-tiu/"]);
});

test("the clock alone closes applications and ends a hackathon", () => {
  const own = (r: R) => changed(r, release(0)).length;
  expect(own(release(9.99))).toBe(0);
  // each is on its own page, in the list and beside the others
  expect(changed(release(9.99), release(10.01))).toEqual(HACKS);
  expect(hackathonOf(release(10.01), "soon")).toMatchObject({
    done: false,
    closed: true,
  });
  expect(changed(release(39.99), release(40.01))).toEqual([
    "/hackathons/",
    "/hackathons/later/",
    "/hackathons/soon/",
    // it is over itself by then, and still names what is ahead
    "/hackathons/undated/",
  ]);
  const over = hackathonOf(release(40.01), "soon")!;
  expect(over).toMatchObject({ done: true, checked: null, ld: null });
  expect(over.words).toEndWith("It is over.");
  expect(SHOWN["/hackathons/"](release(40.01)).events).toHaveLength(1);
});

test("what changes a page names it, and nothing else does", () => {
  const now = (change: (r: R) => void) =>
    changed(release(), release(0, change));
  expect(
    now((r) => {
      Object.assign(r.snapshot.people[0]!, { name: "New", claimed: true });
      r.snapshot.board.counts.rankedGithub++;
    }),
  ).toEqual([]);
  expect(
    now((r) => {
      r.snapshot.people.find((p) => p.gh)!.gh!.stats.outsidePRs++;
    }),
  ).toEqual(["/coding-at-tiu/"]);
  expect(
    now((r) => {
      Object.assign(r.snapshot, { scoringVersion: "99" });
    }),
  ).toEqual(["/method/"]);
  // looked again on the same day; then on the next
  expect(
    now((r) => {
      r.hackathons!.checkedAt = at(1);
    }),
  ).toEqual([]);
  expect(
    now((r) => {
      r.hackathons!.checkedAt = at(24);
    }),
  ).toEqual(HACKS);
  expect(
    now((r) => {
      r.hackathons!.events[1]!.venue = "Elsewhere";
    }),
  ).toEqual(HACKS);
  expect(
    now((r) => {
      r.hackathons!.events.pop();
    }),
  ).toContain("/hackathons/undated/");
  expect(
    now((r) => {
      r.hackathons = null;
    }),
  ).toEqual(HACKS);
});

// The other half: a page that is kept may differ in nothing from a new one, whatever else the release changed.
test("the same code, the same page, through two days of releases", async () => {
  let r = release();
  mock.module("@/lib/data", () => ({
    profile: async () => null, // see profile.test.ts
    wasRemoved: async () => false,
    shared: async (path: keyof typeof SHOWN) => ({
      shown: SHOWN[path](r),
      at: "",
      drawn: { version: "" },
    }),
    hackathon: async (slug: string) => ({
      shown: hackathonOf(r, slug),
      drawn: { version: "" },
    }),
  }));
  const list = await import("@/app/hackathons/page");
  const one = await import("@/app/hackathons/[slug]/page");
  const coding = await import("@/app/coding-at-tiu/page");
  const method = await import("@/app/method/page");
  const params = (slug: string) => ({
    params: Promise.resolve({ slug }),
    searchParams: Promise.resolve({}),
  });
  const pages: Record<string, () => Promise<[ReactNode, unknown]>> = {
    "/hackathons/": async () => [
      await list.default(),
      await list.generateMetadata(),
    ],
    "/coding-at-tiu/": async () => [await coding.default(), coding.metadata],
    "/method/": async () => [await method.default(), method.metadata],
    ...Object.fromEntries(
      ["soon", "later", "undated"].map((slug) => [
        `/hackathons/${slug}/`,
        async () => [
          await one.default(params(slug)),
          await one.generateMetadata(params(slug)),
        ],
      ]),
    ),
  };
  const client = new QueryClient();
  const seen = new Map<string, string>();
  let same = 0;
  // some hours apart, and closer around each deadline and midnight
  for (const h of [
    0, 1, 5, 9, 10, 11, 12, 13, 19, 20, 21, 30, 36, 37, 39, 40, 41, 48,
  ]) {
    r = release(h, (r) => {
      // someone's name and bio, a new one with each release
      Object.assign(r.snapshot.people[h]!, { name: `Someone ${h}` });
    });
    const stamps = sharedStampsOf(r);
    expect(Object.keys(stamps).sort()).toEqual(Object.keys(pages).sort());
    for (const [path, draw] of Object.entries(pages)) {
      // drawing the rules takes a while, and they don't know the time
      if (path === "/method/" && h % 24) continue;
      const [page, meta] = await draw();
      const html =
        renderToStaticMarkup(
          createElement(QueryClientProvider, { client }, page),
        ) + JSON.stringify(meta);
      const key = `${path} ${stamps[path]}`;
      if (seen.has(key)) same++;
      expect(html, `${path} after ${h} hours`).toBe(seen.get(key) ?? html);
      seen.set(key, html);
    }
  }
  // and a page isn't drawn again for nothing: no two codes gave the same one
  expect(new Set(seen.values()).size).toBe(seen.size);
  expect(same).toBeGreaterThan(50);
  // none of them has a date: no year, and no comma waiting for one
  r = release(0, (r) => {
    for (const e of r.hackathons!.events) Object.assign(e, { starts: null });
  });
  expect((await list.generateMetadata()).title).toBe(
    "Upcoming hackathons in Kolkata",
  );
});

test("they show nothing of a release that isn't in their code", () => {
  const src = join(import.meta.dir, "..");
  const bad: string[] = [];
  for (const f of [
    "app/method/page.tsx",
    "app/coding-at-tiu/page.tsx",
    "app/hackathons/page.tsx",
    "app/hackathons/[slug]/page.tsx",
    "app/hackathons/[slug]/opengraph-image.tsx",
    "features/hackathons/event-row.tsx",
    "features/guides/wins-list.tsx",
  ]) {
    const code = readFileSync(join(src, f), "utf8");
    if (/Date\.now|new Date\(\)/.test(code)) bad.push(`${f}: the time`);
    for (const [, type, names, from] of code.matchAll(
      /import (type )?([^;]*?) from "@\/lib\/([\w-]+)"/g,
    )) {
      if (type) continue;
      if (
        /^(release|feed|hackathons|projects|version|release-files)$/.test(from!)
      )
        bad.push(`${f}: ${from}`);
      if (from === "data")
        for (const n of names!.match(/\w+/g) ?? [])
          if (!["shared", "hackathon"].includes(n)) bad.push(`${f}: ${n}`);
    }
  }
  expect(bad).toEqual([]);
});

const kept = (o: Partial<Kept> = {}): Kept => ({
  version: "v1",
  pages: {},
  shared: { "/a/": "1", "/b/": "1" },
  late: [],
  frame: "f",
  all: "v0",
  ...o,
});

test("a release names what it changed, and the next one names it once more", () => {
  const now = { "/a/": "2", "/c/": "1" };
  const first = sharedNews(now, "f", kept());
  expect(first).toEqual({
    pages: ["/a/", "/c/", "/b/"],
    late: ["/a/", "/c/", "/b/"],
  });
  const second = sharedNews(now, "f", kept({ shared: now, late: first.late }));
  expect(second).toEqual({ pages: ["/a/", "/c/", "/b/"], late: [] });
  expect(sharedNews(now, "f", kept({ shared: now, late: [] })).pages).toEqual(
    [],
  );
});

test("not sure: all of them, now and once more", () => {
  const now = { "/a/": "1", "/b/": "1" };
  const all = ["/a/", "/b/"];
  // no release to compare with, or one from before there were codes; then no codes for this one
  for (const before of [null, kept({ shared: undefined })])
    expect(sharedNews(now, "f", before)).toEqual({ pages: null, late: all });
  expect(sharedNews(undefined, "f", kept()).pages).toBeNull();
  // the frame has a tag of its own, but a page drawn in that second has the old one
  expect(sharedNews(now, "g", kept())).toEqual({ pages: [], late: all });
  expect(sharedNews(now, "f", kept({ late: undefined })).pages).toEqual(all);
});
