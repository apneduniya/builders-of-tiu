import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fixture } from "@pipeline/fixture";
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
      r.snapshot.people
        .find((p) => p.id === them.id)!
        .gh!.stats.daily.splice(-1, 1, 99);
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

// A person's own pages are kept until their code changes, so whatever else they showed would be left behind.
test("people's own pages show nothing that isn't in their profile", () => {
  const src = join(import.meta.dir, "..");
  const own = [
    "page.tsx",
    "opengraph-image.tsx",
    "badge.png/route.ts",
    "p/[slug]/page.tsx",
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
