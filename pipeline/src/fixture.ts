// Synthetic snapshot + activity feed for CI and quick local e2e: fake students, run through the real
// scoring, schema and feed code, so the site builds without the private daily data (data/ is git-ignored).
// The same people every day; only their dates move with the clock. Usage: bun src/fixture.ts <out-dir> [count]
import type { Hackathons } from "./hackathons";
import type { RepoStats } from "./repo";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { buildSnapshot, publicFeed } from "./build";
import type { PersonRaw } from "./fetch";
import type { History } from "./history";
import type { Manual } from "./manual";
import type { GitHubUser, PullRequest, Repo } from "./sources/github";
import type { LeetCodeData } from "./sources/leetcode";
import type { Entry } from "./submitted";

const DAY = 86_400_000;

// One seed for good: a new one each day meant a pull request could fail on people it had nothing to do with.
const SEED = 20_814;

// mulberry32: small seeded RNG so every run gives the same people
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const FIRST = ["Arjun", "Riya", "Sayan", "Priya", "Rohit", "Ananya", "Debjit", "Ishita", "Kunal", "Megha", "Sourav", "Tanya", "Abhi", "Neha", "Rahul", "Pooja"];
const LAST = ["Sample", "Example", "Fixture", "Testcase", "Mockley", "Placeholder", "Dummy", "Stubb"];
const LANGS = ["TypeScript", "Python", "Go", "Rust", "Java", "C++", "Kotlin", "Dart"];
const WORDS = ["tracker", "notes", "planner", "chat", "metro", "budget", "quiz", "weather", "parser", "bot", "canvas", "timer"];
const UPSTREAM = ["opensource-lab/toolkit", "civic-tools/maps", "dev-utils/cli", "docs-org/handbook", "ml-kit/models"];
const YEARS = ["1st", "2nd", "3rd", "4th"];
const DEPTS = ["CSE", "ECE", "IT", "BCA", "MCA"];

export function fixture(count = 120, now = Date.now()) {
  if (count > FIRST.length * LAST.length) throw new Error(`at most ${FIRST.length * LAST.length} people`);
  const r = rng(SEED);
  const pick = <T>(xs: readonly T[]) => xs[Math.floor(r() * xs.length)]!;
  const int = (lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
  const iso = (msAgo: number) => new Date(now - msAgo).toISOString();
  const manual: Manual = { leetcode: {}, year: {}, dept: {} };
  const people: PersonRaw[] = [];

  for (let i = 0; i < count; i++) {
    const n = String(i + 1).padStart(3, "0");
    // unique names (16 × 8 = 128): tests find a row by its name
    const name = `${FIRST[i % FIRST.length]} ${LAST[Math.floor(i / FIRST.length) % LAST.length]}`;
    // skill drives everything, so the board spans every level from Newcomer to Top
    const skill = Math.pow(1 - i / count, 1.4);
    const lcOnly = i % 9 === 8;
    const resting = i % 7 === 5; // nothing in the last 100 days, so no rank
    const login = `student-${n}`;
    const key = lcOnly ? `lc:coder-${n}` : login;
    manual.year![key] = pick(YEARS);
    manual.dept![key] = pick(DEPTS);

    const p: PersonRaw = { key, sources: lcOnly ? ["confirmed:fixture"] : ["fixture"], leetcode: [] };

    if (!lcOnly) {
      const repos: Repo[] = Array.from({ length: int(0, Math.round(1 + skill * 9)) }, (_, k) => {
        const lang = pick(LANGS);
        const created = int(5, 600) * DAY;
        return {
          name: `${pick(WORDS)}-${k}`,
          isFork: false,
          isPrivate: false,
          isArchived: false,
          isTemplate: false,
          stargazerCount: Math.round(r() * skill * 60),
          forkCount: Math.round(r() * skill * 8),
          createdAt: iso(created),
          pushedAt: iso(Math.max(0, created - int(3, 60) * DAY)),
          homepageUrl: r() < 0.3 + skill * 0.4 ? `https://${login}.github.io/${k}` : null,
          diskUsage: int(40, 4000),
          description: `A ${pick(WORDS)} for campus life`,
          primaryLanguage: { name: lang },
          languages: { edges: [{ size: int(6_000, 80_000), node: { name: lang } }] },
          defaultBranchRef: { target: { history: { totalCount: int(5, Math.round(10 + skill * 200)), nodes: [{ committedDate: iso(int(1, 200) * DAY) }] } } },
        };
      });
      const prs: PullRequest[] = Array.from({ length: Math.round(r() * skill * 14) }, (_, k) => {
        const repo = pick(UPSTREAM);
        return {
          additions: int(10, 400),
          deletions: int(0, 80),
          title: `Add ${pick(WORDS)} support to the ${pick(WORDS)} module`,
          createdAt: iso((int(1, 300) + 2) * DAY),
          mergedAt: iso(k < 2 ? int(0, 20) * DAY + int(0, 20) * 3_600_000 : int(1, 300) * DAY),
          url: `https://github.com/${repo}/pull/${int(10, 9000)}`,
          mergedBy: { login: "maintainer" },
          repository: { nameWithOwner: repo, stargazerCount: int(50, 5000), isPrivate: false, owner: { login: repo.split("/")[0]!, createdAt: "2018-01-01T00:00:00Z" } },
        };
      });
      const start = now - 364 * DAY;
      const weeks = Array.from({ length: 52 }, (_, w) => ({
        contributionDays: Array.from({ length: 7 }, (_, d) => ({
          contributionCount: r() < skill * 0.8 && !(resting && w >= 37) ? int(1, 12) : 0,
          date: new Date(start + (w * 7 + d) * DAY).toISOString().slice(0, 10),
        })),
      }));
      const user: GitHubUser = {
        id: `U_fixture_${n}`,
        login,
        name,
        bio: `${pick(DEPTS)} @ Techno India University`,
        company: null,
        location: "Kolkata",
        websiteUrl: null,
        createdAt: iso(int(60, 1500) * DAY),
        followers: { totalCount: int(0, 200) },
        socialAccounts: { nodes: [] },
        repositories: { totalCount: repos.length, nodes: repos },
        contributionsCollection: {
          restrictedContributionsCount: 0,
          contributionCalendar: { totalContributions: weeks.flatMap((w) => w.contributionDays).reduce((s, d) => s + d.contributionCount, 0), weeks },
        },
        organizations: { nodes: [] },
      };
      p.github = { user, prs, prTotal: prs.length, readmeLinks: { leetcode: [], linkedin: [] }, fetchedAt: iso(0) };
    }

    if (lcOnly || r() < 0.6) {
      const username = lcOnly ? `coder-${n}` : `${login}-lc`;
      const contests = r() < skill ? int(1, 30) : 0;
      const data: LeetCodeData = {
        user: {
          username,
          profile: { realName: name, school: "Techno India University", countryName: "India", ranking: int(10_000, 3_000_000), userAvatar: null },
          githubUrl: lcOnly ? null : `https://github.com/${login}`,
          linkedinUrl: null,
          submitStatsGlobal: {
            acSubmissionNum: [
              { difficulty: "Easy", count: Math.round(r() * skill * 300) },
              { difficulty: "Medium", count: Math.round(r() * skill * 400) },
              { difficulty: "Hard", count: Math.round(r() * skill * 90) },
            ],
          },
        },
        contest: contests ? { rating: 1300 + skill * 1100 * r() + 200, attendedContestsCount: contests, topPercentage: null } : null,
        recentAcTimestamps: Array.from({ length: int(0, 20) }, () => Math.floor((now - int(0, 60) * DAY) / 1000)),
      };
      p.leetcode.push({ username, foundIn: lcOnly ? "seed" : "manual", data, fetchedAt: iso(0) });
      if (!lcOnly) manual.leetcode![key] = username;
    }
    people.push(p);
  }

  const claimed = new Map(people.flatMap((p, i) => (p.github && i % 10 === 0 ? [[p.github.user.id, { linkedin: null }] as const] : [])));
  // a month of history with neighbours swapped, so movement and "Climbers" have something to show
  const { ranks, snapshot: first } = buildSnapshot(people, manual, [], now);
  const shuffled = (by: number) => Object.fromEntries(Object.entries(ranks).map(([id, [g, l]]) => [id, [g && g + ((g * 7) % by), l && l + ((l * 5) % by)] as [number | null, number | null]]));
  // the days since then are quieter, as they are on the real board: people trade places with those beside them
  const history: History = [31, 8, 6, 5, 4, 3, 2, 1].map((d) => ({ date: iso(d * DAY).slice(0, 10), ranks: shuffled(d > 7 ? d : 1 + (d % 3)) }));
  // one person has a photo (drawn below), everyone else the identicon
  const photo = first.people[0]!.id;
  const { snapshot } = buildSnapshot(people, manual, [], now, history, new Set([photo]), claimed);
  // three of them claimed theirs today
  const claims = [...claimed.keys()].slice(0, 3).map((github_id, i) => ({ github_id, person_id: "", login: "", class_of: null, dept: null, linkedin: null, leetcode: null, leetcode_verified_at: null, hidden: 0, claimed_at: iso(i * 60_000) }));
  const feed = publicFeed(people, snapshot, { exportedAt: iso(0), claims, joins: [] }, now);
  return { snapshot, feed };
}

/** Made-up hackathons: open near campus, closed to applications, with the least an organiser fills in, without a date, and over. */
function sampleHackathons(now: number): Hackathons {
  const at = (days: number) => new Date(now + days * 86_400_000).toISOString();
  return {
    schema: 1,
    checkedAt: at(0),
    events: [
      { slug: "sample-hack", name: "Sample Hack 1.0", starts: at(20), ends: at(21), applyBy: at(8), venue: "Sample Building", city: "Salt Lake", team: [2, 4], nearby: true },
      { slug: "example-jam", name: "Example Jam", starts: at(24), ends: at(25), applyBy: at(-1), venue: "Example College", city: "Kalyani", team: [3, 3], nearby: false },
      { slug: "bare-hack", name: "Bare Hack", starts: at(60), ends: at(61), applyBy: null, venue: null, city: "Kolkata", team: null, nearby: false },
      { slug: "undated-hack", name: "Undated Hack", starts: null, ends: null, applyBy: at(12), venue: "Example Institute", address: "Example Institute, Example Road, Durgapur, West Bengal", city: "Durgapur", team: [2, 4], nearby: false, firstOnline: true, source: "Unstop", url: "https://unstop.com/hackathons/undated-hack" },
      { slug: "over-hack", name: "Over Hack", starts: at(-9), ends: at(-8), applyBy: at(-20), venue: "Sample Building", city: "Kolkata", team: [1, 4], nearby: false },
    ],
  };
}

/** Four of the newest projects in the feed, added by their makers: without pictures, so each shows what it is built with. */
function sampleProjects({ snapshot, feed }: ReturnType<typeof fixture>): Entry[] {
  const theirs = feed.events.filter((e) => e.repo && (e.kind === "shipped" || e.kind === "started"));
  const each = [...new Map(theirs.map((e) => [e.repo!, e])).values()].slice(0, 4);
  return each.map((e, i) => ({
    repo: e.repo!,
    person: e.person,
    name: `Sample project ${i + 1}`,
    does: "Helps with one part of campus life",
    kind: "study",
    tag: null,
    live: `https://sample-${i + 1}.example.com/`,
    about: null,
    demo: null,
    looking: [],
    shots: [],
    stars: 0,
    lang: e.lang,
    added: snapshot.generatedAt,
  }));
}

if (import.meta.main) {
  const out = process.argv[2];
  if (!out) throw new Error("usage: bun src/fixture.ts <out-dir> [count]");
  const { snapshot, feed } = fixture(Number(process.argv[3] ?? 120));
  mkdirSync(out, { recursive: true });
  await Bun.write(join(out, "snapshot.json"), JSON.stringify(snapshot));
  await Bun.write(join(out, "activity.json"), JSON.stringify(feed));
  await Bun.write(join(out, "submitted.json"), JSON.stringify(sampleProjects({ snapshot, feed })));
  await Bun.write(join(out, "hackathons.json"), JSON.stringify(sampleHackathons(Date.parse(snapshot.generatedAt))));
  await Bun.write(join(out, "repo.json"), JSON.stringify({ schema: 1, checkedAt: snapshot.generatedAt, stars: 1234 } satisfies RepoStats));
  // the made-up photo, where the site serves the mirrored ones from
  const avatars = join(out, "..", "public", "avatars");
  const face = snapshot.people.find((p) => p.avatar)!.id;
  mkdirSync(avatars, { recursive: true });
  const art = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><rect width="512" height="512" fill="#7cc4e8"/><circle cx="256" cy="210" r="96" fill="#f3c9a5"/><rect x="96" y="330" width="320" height="182" rx="90" fill="#2f5bea"/></svg>');
  for (const size of [96, 160, 256, 512]) await sharp(art).resize(size).webp().toFile(join(avatars, `${face}-${size}.webp`));
  const levels = snapshot.people.reduce<Record<string, number>>((m, p) => ((m[p.gh?.level ?? "–"] = (m[p.gh?.level ?? "–"] ?? 0) + 1), m), {});
  console.log(`fixture: ${snapshot.people.length} people, ${feed.events.length} feed events, GitHub levels ${JSON.stringify(levels)} → ${out}`);
}
