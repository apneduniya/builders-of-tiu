import { describe, expect, mock, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fixture } from "@pipeline/fixture";
import type { Project } from "@pipeline/projects";
import type { Submitted } from "@pipeline/submitted";
import { NOBODY } from "@pipeline/talk";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { frameOf, MAKER } from "./frame";
import { profilesOf, stampOf, stampsOf } from "./profile";

const release = () => {
  const { snapshot, feed } = fixture(60, Date.parse("2026-12-20T06:00:00Z"));
  return structuredClone({ snapshot, feed, projects: {} });
};
type R = ReturnType<typeof release>;
const ranked = (r: R) =>
  r.snapshot.people
    .filter((p) => p.gh?.rank)
    .sort((a, b) => a.gh!.rank! - b.gh!.rank!);
/** whose page changes when this happens to the release */
const after = (change: (r: R) => void) => {
  const [before, now] = [release(), release()];
  change(now);
  const [a, b] = [stampsOf(before), stampsOf(now)];
  return Object.keys({ ...a, ...b }).filter((id) => a[id] !== b[id]);
};

describe("whose page a release changes", () => {
  test("nobody's, when only its time is new", () => {
    expect(
      after((r) => {
        r.snapshot.generatedAt = "2026-12-20T07:00:00.000Z";
        r.feed.generatedAt = r.snapshot.generatedAt;
      }),
    ).toEqual([]);
  });

  test("someone's new work: theirs, and the people beside them on the board", () => {
    const around = ranked(release()).slice(17, 24);
    const them = around[3]!;
    const changed = after((r) => {
      const { gh } = r.snapshot.people.find((p) => p.id === them.id)!;
      gh!.stats.daily.splice(-1, 1, 99);
      gh!.score += 0.1;
    });
    expect(changed.sort()).toEqual(around.map((p) => p.id).sort());
  });

  test("two people change places: theirs, and those who see them", () => {
    const changed = after((r) => {
      const [a, b] = ranked(r).slice(20, 22);
      [a!.gh!.rank, b!.gh!.rank] = [b!.gh!.rank, a!.gh!.rank];
      [a!.gh!.score, b!.gh!.score] = [b!.gh!.score, a!.gh!.score];
    });
    const all = ranked(release()).map((p) => p.id);
    expect(changed).toContain(all[20]!);
    expect(changed).toContain(all[21]!);
    expect(changed).not.toContain(all[0]!);
    expect(changed.length).toBeLessThan(20);
  });

  // the last one rests: the same two releases as when they come back, the other way round
  test.each([
    ["GitHub", "gh", "rankedGithub"],
    ["LeetCode", "lc", "rankedLeetcode"],
  ] as const)("one more or fewer ranked on %s: those who rank there, and nobody else", (_, on, count) => {
    const { people, board } = release().snapshot;
    const there = people.filter((p) => p[on]?.rank).map((p) => p.id);
    expect(there.length).toBeLessThan(people.length);
    const changed = after((r) => {
      const last = r.snapshot.people.find(
        (p) => p[on]?.rank === board.counts[count],
      )!;
      last[on]!.rank = null;
      r.snapshot.board.counts[count]--;
    });
    expect(changed.sort()).toEqual(there.sort());
  });

  test("a picture of a project: its owner's", () => {
    const owner = ranked(release()).find((p) => p.gh!.repos.length)!;
    const key = `${owner.github}/${owner.gh!.repos[0]!.name}`;
    expect(
      after((r) => {
        (r.projects as Record<string, unknown>)[key] = { shot: "x.webp" };
      }),
    ).toEqual([owner.id]);
  });

  test("who wrote a project: people here by name, others by login, and nobody who was taken off", () => {
    const r = release();
    const [owner, friend] = ranked(r).filter((p) => p.gh!.repos.length);
    Object.assign(owner!, { github: "emtypyie" });
    Object.assign(owner!.gh!.repos[0]!, {
      name: "Emtypyie.cli",
      description: "Package manager",
    });
    const projects = {
      "emtypyie/Emtypyie.cli": {
        shot: "x.webp",
        contributors: [
          { login: friend!.github!.toUpperCase(), commits: 9 },
          { login: "outsider", commits: 2 },
          { login: "Taken-Off", commits: 1 },
        ],
      },
    } as unknown as R["projects"];
    const it = profilesOf({ ...r, projects, removed: ["/u/taken-off/"] })(
      owner!.id,
    )!;
    expect(it.pages["emtypyie-cli"]!.crew.map((c) => c.id ?? c.login)).toEqual([
      owner!.id,
      friend!.id,
      "outsider",
    ]);
    expect(it.projects["Emtypyie.cli"]).not.toHaveProperty("contributors");
  });

  test("someone who joins or leaves", () => {
    const left = release().snapshot.people.at(-1)!.id;
    expect(after((r) => r.snapshot.people.pop())).toContain(left);
    expect(profilesOf(release())("nobody")).toBeNull();
  });
});

test("the same page has the same code, however it was made", () => {
  const r = release();
  const [id, code] = Object.entries(stampsOf(r))[0]!;
  expect(stampOf(profilesOf(r)(id))).toBe(code);
  expect(code).toMatch(/^[0-9a-f]{10}$/);
});

/** The first person's own project, as its maker added it, and what the pipeline knows of it. */
const withProject = (
  known: Partial<Project> = {},
  repo: { lang?: string; stars?: number } = {},
) => {
  const r = release();
  const maker = r.snapshot.people.find((p) => p.gh)!;
  const full = `${maker.github}/snip`;
  const live = "https://snip.example.com/";
  const project: Project = {
    stack: [],
    shot: null,
    shotOf: null,
    live,
    demo: null,
    asked: live,
    checkedAt: 1,
    ...known,
  };
  const entry: Submitted = {
    repo: full,
    person: maker.id,
    name: "Snip",
    does: "Cuts long links short",
    kind: "tools",
    tag: null,
    live,
    about: null,
    demo: null,
    looking: [],
    shots: [],
    lang: repo.lang ?? null,
    stars: repo.stars ?? 0,
    added: "2026-12-01",
  };
  return { ...r, projects: { [full]: project }, added: [entry], maker };
};

test("looking at a project again without finding anything new leaves its maker's pages as they were", () => {
  const code = (known: Partial<Project>) => {
    const { maker, ...r } = withProject(known);
    return stampsOf(r)[maker.id];
  };
  expect(code({ checkedAt: 2 })).toBe(code({ checkedAt: 1 }));
  expect(code({ stack: ["go"] })).not.toBe(code({}));
});

test("the frame is the star count, how many people, and the maker's photo", () => {
  const { snapshot } = release();
  const maker = { ...snapshot.people[0]!, id: MAKER, name: "A", avatar: true };
  const people = [...snapshot.people, maker];
  const repo = { schema: 1, checkedAt: "", stars: 7 } as const;
  expect(frameOf({ repo, snapshot: { ...snapshot, people } })).toEqual({
    stars: 7,
    people: people.length,
    maker: "A",
  });
  expect(frameOf({ repo: null, snapshot })).toMatchObject({
    stars: null,
    maker: null,
  });
});

// Where someone has no rank their profile has 0 for how many do, so their page may not say it.
let it: object;
const replaceData = () => {
  // nothing said about any project
  mock.module("@/lib/talk", () => ({
    talkAbout: async () => NOBODY,
    cheerCounts: async () => new Map(),
  }));
  mock.module("@/lib/data", () => ({
    profile: async () => it,
    wasRemoved: async () => false,
    // a module that is replaced twice keeps the names it had first (shared-pages.test.ts)
    shared: async () => null,
    hackathon: async () => null,
  }));
};

test("a page says how many are ranked only beside a rank", async () => {
  replaceData();
  const { default: Page } = await import("@/app/u/[id]/page");
  const client = new QueryClient();
  const r = release();
  const { people, board, generatedAt: at } = r.snapshot;
  const all = {
    github: board.counts.rankedGithub,
    leetcode: board.counts.rankedLeetcode,
  };
  const draw = async (id: string, of = profilesOf(r)(id)!.of) => {
    it = { ...profilesOf(r)(id), of, at, drawn: { version: "", id } };
    const page = await Page({
      params: Promise.resolve({ id }),
      searchParams: Promise.resolve({}),
    });
    return renderToStaticMarkup(
      createElement(QueryClientProvider, { client }, page),
    );
  };
  // nobody in the fixture rests on LeetCode
  people.find((p) => p.gh?.rank && p.lc)!.lc!.rank = null;
  people.find((p) => !p.gh)!.lc!.rank = null;
  // one of each kind: ranked, resting or not there, on either board
  const kinds = new Map(
    people.map((p) => [`${p.gh && !!p.gh.rank} ${p.lc && !!p.lc.rank}`, p.id]),
  );
  expect(kinds.size).toBe(7);
  for (const id of kinds.values())
    expect(await draw(id)).toBe(await draw(id, all));
  expect(await draw(ranked(r)[0]!.id)).toContain(
    `of ${all.github} active students`,
  );
});

test("a project's page names its language without a logo, and nobody's zero commits", async () => {
  replaceData();
  const { default: Page, generateMetadata } = await import(
    "@/app/u/[id]/p/[slug]/page"
  );
  const draw = async (...of: Parameters<typeof withProject>) => {
    const { maker, ...r } = withProject(...of);
    it = {
      ...profilesOf(r)(maker.id),
      at: "",
      drawn: { version: "", id: maker.id },
    };
    const params = Promise.resolve({ id: maker.id, slug: "snip" });
    const client = new QueryClient();
    const page = await Page({ params });
    return {
      about: (await generateMetadata({ params }))!.description,
      html: renderToStaticMarkup(
        createElement(QueryClientProvider, { client }, page),
      ),
    };
  };
  const friend = { login: "a-friend", commits: 3 };
  const matlab = await draw(
    { contributors: [friend] },
    { lang: "MATLAB", stars: 5 },
  );
  expect(matlab.html).toContain("<li>MATLAB</li>");
  expect(matlab.html).toContain("3 commits");
  expect(matlab.html).toContain("Maker");
  expect(matlab.html).not.toContain("0 commits");
  expect(matlab.about).toStartWith("Cuts long links short. Made by ");
  // stars don't wait for commits, and a card with nothing in it isn't there
  expect((await draw({}, { stars: 5 })).html).toContain("<b>5</b>");
  expect((await draw()).html).not.toContain("Built with");
});

// A person's own pages are kept until their code changes, so whatever else they showed would be left behind.
test("people's own pages show nothing that isn't in their profile", () => {
  const src = join(import.meta.dir, "..");
  const own = [
    "page.tsx",
    "opengraph-image.tsx",
    "badge.png/route.ts",
    "p/[slug]/page.tsx",
    "p/[slug]/badge.png/route.ts",
    "p/[slug]/opengraph-image.tsx",
  ].map((f) => `app/u/[id]/${f}`);
  const parts = readdirSync(join(src, "features/profile"))
    .filter((f) => /(?<!\.test)\.tsx?$/.test(f))
    .map((f) => `features/profile/${f}`);
  const bad: string[] = [];
  for (const f of [...own, ...parts, "features/activity/person-timeline.tsx"]) {
    const code = readFileSync(join(src, f), "utf8");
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
          if (!["profile", "person", "wasRemoved"].includes(n))
            bad.push(`${f}: ${n}`);
    }
  }
  expect(bad).toEqual([]);
});
