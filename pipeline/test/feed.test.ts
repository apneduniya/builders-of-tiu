import { describe, expect, test } from "bun:test";
import { publicFeed } from "../src/build";
import type { ClaimsFile } from "../src/claims";
import { faviconFile, iconLinks, pngFromIco, privateAddress } from "../src/favicons";
import { archiveFeed, buildFeed, cleanText, istDay, liveUrl } from "../src/feed";
import type { PersonRaw } from "../src/fetch";
import type { Snapshot } from "../src/schema";
import type { GitHubUser, PullRequest, Repo } from "../src/sources/github";

const NOW = Date.parse("2026-12-22T00:30:00Z"); // 06:00 IST, when the daily job runs

const repo = (o: Partial<Repo> = {}): Repo => ({
  name: "rail-tracker",
  isFork: false,
  isPrivate: false,
  isArchived: false,
  isTemplate: false,
  stargazerCount: 0,
  forkCount: 0,
  createdAt: "2026-12-10T08:00:00Z",
  pushedAt: "2026-12-14T08:00:00Z",
  homepageUrl: null,
  diskUsage: 400,
  description: "Live train positions for Kolkata suburban lines",
  primaryLanguage: { name: "TypeScript" },
  languages: { edges: [] },
  defaultBranchRef: { target: { history: { totalCount: 12 } } },
  ...o,
});

const pr = (o: Partial<PullRequest> & { repo?: string; isPrivate?: boolean; stars?: number } = {}): PullRequest => ({
  additions: 120,
  deletions: 10,
  title: "feat(parser): handle nested tables in the markdown parser",
  createdAt: "2026-12-15T10:00:00Z",
  mergedAt: "2026-12-18T10:00:00Z",
  url: "https://github.com/acme/docs/pull/42",
  mergedBy: { login: "maintainer" },
  repository: {
    nameWithOwner: o.repo ?? "acme/docs",
    stargazerCount: o.stars ?? 900,
    isPrivate: o.isPrivate ?? false,
    owner: { login: (o.repo ?? "acme/docs").split("/")[0]!, createdAt: "2019-01-01T00:00:00Z" },
  },
  ...o,
});

const person = (repos: Repo[], prs: PullRequest[], id = "U_alice", login = "alice"): PersonRaw =>
  ({
    key: login,
    sources: [],
    leetcode: [],
    github: {
      user: { id, login, repositories: { totalCount: repos.length, nodes: repos } } as unknown as GitHubUser,
      prs,
      prTotal: prs.length,
      readmeLinks: { leetcode: [], linkedin: [] },
      fetchedAt: "2026-12-21T00:30:00Z",
    },
  }) as PersonRaw;

const snap = (ids: [string, string][]) =>
  ({ people: ids.map(([ghId, id]) => ({ id, ghId, gh: { rank: 1 } })) }) as unknown as Snapshot;
const listed = snap([["U_alice", "alice"]]);

describe("cleanText", () => {
  test("drops conventional-commit prefixes and capitalises", () =>
    expect(cleanText("feat(api): add rate limits to search")).toBe("Add rate limits to search"));
  test("removes links, emails, phone numbers and handles", () => {
    const t = cleanText("Fix login for a@b.com see https://x.com/foo call 9876543210 thanks @bob");
    expect(t).not.toMatch(/@|x\.com|98765/);
  });
  test("says nothing for low-signal titles", () => {
    for (const t of ["fix", "Update", "wip", "Merge", "changes", "readme"]) expect(cleanText(t)).toBeNull();
  });
  test("marks of Markdown go, the same signs inside a word stay", () => {
    expect(cleanText("A 2D platformer made with Unity and C#")).toBe("A 2D platformer made with Unity and C#");
    expect(cleanText("feat: read user_id from the session")).toBe("Read user_id from the session");
    expect(cleanText("## **Notes** for _every_ `course`, fixes #12")).toBe("Notes for every course, fixes 12");
  });
  test("words count in any script", () => {
    for (const t of ["\u09aa\u09a1\u09bc\u09be\u09b0 \u09a8\u09cb\u099f \u098f\u0995 \u099c\u09be\u09af\u09bc\u0997\u09be\u09af\u09bc", "\u0928\u094b\u091f\u094d\u0938 \u0938\u093e\u091d\u093e \u0915\u0930\u0947\u0902"]) expect(cleanText(t)).toBe(t);
  });
  test("cuts long text on a word boundary", () => {
    const t = cleanText("Add a much longer description of the change that goes well past the seventy character limit");
    expect(t).toBe("Add a much longer description of the change that goes well past the…");
  });
});

describe("liveUrl", () => {
  test("accepts a real site, with or without a scheme", () => {
    expect(liveUrl("rail.vercel.app")).toBe("https://rail.vercel.app/");
    expect(liveUrl("https://rail.dev")).toBe("https://rail.dev/");
  });
  test("refuses GitHub, DOIs and social links", () => {
    for (const u of ["https://github.com/alice/rail", "https://doi.org/10.1/x", "https://x.com/alice", "https://instagram.com/a", "localhost"])
      expect(liveUrl(u)).toBeNull();
  });
});

test("istDay uses India's calendar day", () => expect(istDay("2026-12-21T20:00:00Z")).toBe("2026-12-22"));

describe("buildFeed", () => {
  test("a merged PR into someone else's public repo becomes an event", () => {
    const f = buildFeed([person([], [pr()])], listed, null, NOW);
    expect(f.events).toHaveLength(1);
    const e = f.events[0]!;
    expect(e).toMatchObject({ kind: "pr", person: "alice", repo: "acme/docs", count: 1, date: "2026-12-18", url: "https://github.com/acme/docs/pull/42" });
    expect(e.text).toBe("Handle nested tables in the markdown parser");
  });

  test("leaves out private repos, self-merged PRs, unmerged dates and old work", () => {
    const prs = [
      pr({ isPrivate: true }),
      pr({ repo: "acme/x" }), // fetched before isPrivate existed (set below)
      pr({ mergedBy: { login: "alice" }, repo: "team/app" }),
      pr({ mergedAt: null, repo: "acme/y" }),
      pr({ mergedAt: "2026-10-01T00:00:00Z", repo: "acme/z" }),
      pr({ title: "Fix typo", repo: "acme/w" }),
    ];
    prs[1]!.repository.isPrivate = undefined;
    expect(buildFeed([person([], prs)], listed, null, NOW).events).toHaveLength(0);
  });

  test("folds several PRs into one repo on one day", () => {
    const prs = [pr({ title: "fix", url: "https://github.com/acme/docs/pull/43", mergedAt: "2026-12-18T12:00:00Z" }), pr(), pr({ mergedAt: "2026-12-16T10:00:00Z" })];
    const [e, before] = buildFeed([person([], prs)], listed, null, NOW).events;
    expect(before).toMatchObject({ date: "2026-12-16", count: 1 });
    expect(e!.count).toBe(2);
    expect(e!.text).toBe("Handle nested tables in the markdown parser");
    expect(e!.url).toBe("https://github.com/acme/docs");
  });

  test("new projects: started, or shipped with a live link; filtered like the board", () => {
    // each on a day of its own: a person gets two events a day, which would hide the rest
    const repos = [
      repo(),
      repo({ name: "site", homepageUrl: "site.vercel.app" }),
      repo({ name: "secret", isPrivate: true, createdAt: "2026-12-11T08:00:00Z" }),
      repo({ name: "dump", createdAt: "2026-12-12T08:00:00Z", pushedAt: "2026-12-12T09:00:00Z" }), // one-day dump fails the project filter
      repo({ name: "old", createdAt: "2026-09-01T00:00:00Z" }),
      repo({ name: "fork", isFork: true, createdAt: "2026-12-13T08:00:00Z" }),
    ];
    const kinds = buildFeed([person(repos, [])], listed, null, NOW).events.map((e) => [e.kind, e.repo, e.live]);
    expect(kinds).toEqual([
      ["shipped", "alice/site", "https://site.vercel.app/"],
      ["started", "alice/rail-tracker", null],
    ]);
  });

  test("only listed people, and at most two events per person per day", () => {
    const prs = ["a/one", "b/two", "c/three"].map((r) => pr({ repo: r }));
    const f = buildFeed([person([], prs), person([], [pr()], "U_bob", "bob")], listed, null, NOW);
    expect(f.events.map((e) => e.person)).toEqual(["alice", "alice"]);
  });

  test("claims in the window, unless hidden", () => {
    const claims = {
      exportedAt: "",
      joins: [],
      claims: [
        { github_id: "U_alice", person_id: "alice", login: "alice", class_of: null, dept: null, linkedin: null, leetcode: null, leetcode_verified_at: null, hidden: 0, claimed_at: "2026-12-20T05:00:00Z" },
        { github_id: "U_bob", person_id: "bob", login: "bob", class_of: null, dept: null, linkedin: null, leetcode: null, leetcode_verified_at: null, hidden: 1, claimed_at: "2026-12-20T05:00:00Z" },
        { github_id: "U_carol", person_id: "carol", login: "carol", class_of: null, dept: null, linkedin: null, leetcode: null, leetcode_verified_at: null, hidden: 0, claimed_at: "2026-10-01T05:00:00Z" },
      ],
    } as ClaimsFile;
    const f = buildFeed([], snap([["U_alice", "alice"], ["U_bob", "bob"], ["U_carol", "carol"]]), claims, NOW);
    expect(f.events.map((e) => [e.kind, e.person])).toEqual([["claimed", "alice"]]);
  });

  test("newest day first, merged PRs before new projects on the same day", () => {
    const repos = [repo({ createdAt: "2026-12-18T01:00:00Z", pushedAt: "2026-12-20T00:00:00Z" }), repo({ name: "later", createdAt: "2026-12-19T01:00:00Z", pushedAt: "2026-12-20T02:00:00Z" })];
    const f = buildFeed([person(repos, [pr(), pr({ repo: "z/z", mergedAt: "2026-12-20T01:00:00Z" })])], listed, null, NOW);
    expect(f.events.map((e) => `${e.date} ${e.kind}`)).toEqual(["2026-12-20 pr", "2026-12-19 started", "2026-12-18 pr", "2026-12-18 started"]);
  });

  test("ids are stable across runs", () => {
    const a = buildFeed([person([], [pr()])], listed, null, NOW).events[0]!.id;
    const b = buildFeed([person([], [pr()])], listed, null, NOW + 3_600_000).events[0]!.id;
    expect(a).toBe(b);
  });

  test("publicFeed drops an event that still looks like private data", () => {
    const leaky = repo({ name: "contact", description: "Reach the team" });
    const f = publicFeed([person([leaky], [])], listed, null, NOW);
    expect(f.events).toHaveLength(1);
    // a repo name can't be cleaned like text: an email-shaped one is dropped, not published
    const bad = repo({ name: "me@mail.com" });
    expect(publicFeed([person([bad], [])], listed, null, NOW).events).toHaveLength(0);
  });
});

describe("favicons", () => {
  test("private, loopback, Tailscale and link-local addresses are refused", () => {
    for (const ip of ["127.0.0.1", "10.0.0.5", "192.168.1.1", "172.20.0.1", "100.95.71.119", "169.254.169.254", "0.0.0.0", "192.0.0.1", "198.18.0.1", "224.0.0.1", "::", "::1", "fe80::1", "fd7a:115c::1", "ff02::1", "::ffff:127.0.0.1"])
      expect(privateAddress(ip)).toBe(true);
    for (const ip of ["76.76.21.21", "104.16.0.1", "2606:4700::1"]) expect(privateAddress(ip)).toBe(false);
  });
  test("icon links: biggest declared first, then /favicon.ico", () => {
    const html = `<link rel="icon" href="/a.png" sizes="16x16"><link rel="apple-touch-icon" href="/touch.png"><link rel="icon" href="data:,x">`;
    expect(iconLinks(html, new URL("https://site.dev/app/"))).toEqual(["https://site.dev/touch.png", "https://site.dev/a.png", "https://site.dev/favicon.ico"]);
  });
  test("pulls the PNG out of an .ico and ignores BMP-only icons", () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4]);
    const ico = Buffer.alloc(22 + png.length);
    ico.writeUInt16LE(0, 0);
    ico.writeUInt16LE(1, 2);
    ico.writeUInt16LE(1, 4);
    ico[6] = 32;
    ico.writeUInt32LE(png.length, 14);
    ico.writeUInt32LE(22, 18);
    png.copy(ico, 22);
    expect(pngFromIco(ico)?.equals(png)).toBe(true);
    const bmp = Buffer.from(ico);
    bmp[22] = 0x28;
    expect(pngFromIco(bmp)).toBeNull();
  });
  test("file names are safe", () => expect(faviconFile("My-App.Vercel.app")).toBe("my-app-vercel-app.png"));
});

describe("share archive", () => {
  const now = NOW;
  const fresh = (events: ReturnType<typeof buildFeed>["events"]) => ({ schema: 1 as const, generatedAt: "", days: 30, events });
  const old = (o: Partial<ReturnType<typeof buildFeed>["events"][number]>) =>
    ({ id: "x1", date: "2026-10-01", at: "2026-10-01T00:00:00Z", person: "alice", kind: "started", repo: "alice/rail-tracker", text: null, url: null, live: null, count: 1, lang: null, stars: null, ...o }) as ReturnType<typeof buildFeed>["events"][number];

  test("keeps aged-out events whose work is still public", () => {
    const prev = { ...fresh([old({})]), archive: [old({ id: "x2" })] };
    const kept = archiveFeed(fresh([]), prev, [person([repo()], [])], listed, now);
    expect(kept.map((e) => e.id).sort()).toEqual(["x1", "x2"]);
  });
  test("drops them when the repo went private or is gone, or the person left", () => {
    const prev = fresh([old({})]);
    expect(archiveFeed(fresh([]), prev, [person([repo({ isPrivate: true })], [])], listed, now)).toEqual([]);
    expect(archiveFeed(fresh([]), prev, [person([], [])], listed, now)).toEqual([]);
    expect(archiveFeed(fresh([]), prev, [person([repo()], [])], snap([]), now)).toEqual([]);
  });
  test("a merged PR stays while a public PR into that repo is still in the data", () => {
    const prev = fresh([old({ kind: "pr", repo: "acme/docs" })]);
    expect(archiveFeed(fresh([]), prev, [person([], [pr()])], listed, now)).toHaveLength(1);
    expect(archiveFeed(fresh([]), prev, [person([], [pr({ isPrivate: true })])], listed, now)).toHaveLength(0);
  });
  test("one written before a stricter rule for private details is dropped, and doesn't stop the build", () => {
    const prev = fresh([old({ text: "Call me on +919876543210" }), old({ id: "x2", text: "Tracks trains" })]);
    expect(archiveFeed(fresh([]), prev, [person([repo()], [])], listed, now).map((e) => e.id)).toEqual(["x2"]);
  });
  test("leaves the 30-day window to the fresh feed, and forgets after a year", () => {
    const inWindow = old({ id: "w", date: "2026-12-10" }); // dropped from today's feed = no longer true
    const ancient = old({ id: "a", date: "2025-11-01" });
    expect(archiveFeed(fresh([]), fresh([inWindow, ancient]), [person([repo()], [])], listed, now)).toEqual([]);
  });
});
