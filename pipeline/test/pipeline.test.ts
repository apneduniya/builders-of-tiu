import { describe, expect, spyOn, test } from "bun:test";
import { assertNoPII, buildSnapshot, dataTime, markPhotos, onePerAccount } from "../src/build";
import type { PersonRaw } from "../src/fetch";
import type { History } from "../src/history";
import { findLeetCodeUsernames, findLinkedIn, linkGitHubLeetCode, portfolioUrl, classFromText, tiuFromText } from "../src/link";
import { bq, githubScore, isMeaningfulPR, isProject, leetcodeScore, level } from "../src/score";
import * as stats from "../src/stats";
import { streaks, topRepos, why } from "../src/stats";
import type { GitHubUser, Repo } from "../src/sources/github";

const NOW = Date.parse("2026-12-17T00:00:00Z");

const repo = (o: Partial<Repo> & { commits?: number; lastOwn?: string }): Repo => ({
  name: o.name ?? "app",
  isFork: o.isFork ?? false,
  isArchived: false,
  isTemplate: false,
  stargazerCount: o.stargazerCount ?? 0,
  forkCount: o.forkCount ?? 0,
  createdAt: o.createdAt ?? "2026-01-01T00:00:00Z",
  pushedAt: o.pushedAt ?? "2026-03-01T00:00:00Z",
  homepageUrl: o.homepageUrl ?? null,
  diskUsage: o.diskUsage ?? 500,
  description: null,
  primaryLanguage: { name: "TypeScript" },
  languages: { edges: [{ size: 20_000, node: { name: "TypeScript" } }] },
  defaultBranchRef: { target: { history: { totalCount: o.commits ?? 20, ...(o.lastOwn ? { nodes: [{ committedDate: o.lastOwn }] } : {}) } } },
});

const user = (repos: Repo[], o: Partial<GitHubUser> = {}): GitHubUser => ({
  id: "U1",
  login: "alice",
  name: "Alice Das",
  bio: "CSE @ Techno India University",
  company: null,
  location: "Kolkata",
  websiteUrl: null,
  createdAt: "2024-01-01T00:00:00Z",
  followers: { totalCount: 5 },
  socialAccounts: { nodes: [{ provider: "LINKEDIN", url: "https://www.linkedin.com/in/alice-das" }, { provider: "TWITTER", url: "https://x.com/alice" }] },
  repositories: { totalCount: repos.length, nodes: repos },
  contributionsCollection: {
    restrictedContributionsCount: 0,
    contributionCalendar: {
      totalContributions: 100,
      weeks: Array.from({ length: 52 }, (_, i) => ({ contributionDays: [{ contributionCount: i % 2 ? 2 : 0, date: new Date(NOW - (51 - i) * 7 * 86_400_000).toISOString().slice(0, 10) }] })),
    },
  },
  organizations: { nodes: [] },
  ...o,
});

describe("project filter", () => {
  test("drops forks without own work", () => expect(isProject(repo({ isFork: true, commits: 3 })).ok).toBe(false));
  test("drops tiny commit counts", () => expect(isProject(repo({ commits: 3 })).ok).toBe(false));
  test("24 hours decide, not the calendar day", () => {
    // 22:23 to 01:55 in India: two dates, one sitting
    expect(isProject(repo({ createdAt: "2026-12-26T16:53:20Z", pushedAt: "2026-12-26T20:25:59Z" })).ok).toBe(false);
    expect(isProject(repo({ createdAt: "2026-12-26T16:53:20Z", pushedAt: "2026-12-27T16:53:20Z" })).ok).toBe(true);
  });
  test("tells the owner what is missing", () => {
    expect(isProject(repo({ commits: 3 })).why).toBe("3 of 5 commits from your GitHub account");
    expect(isProject(repo({ name: "netflix-clone", commits: 12 })).why).toBe("named like a tutorial, so 12 of 20 commits");
  });
  test("tutorial clones need 20+ commits", () => {
    expect(isProject(repo({ name: "netflix-clone", commits: 12 })).ok).toBe(false);
    expect(isProject(repo({ name: "netflix-clone", commits: 25 })).ok).toBe(true);
  });
});

describe("project ageing (v0.4)", () => {
  const pts = (repos: Repo[], key: string) => githubScore(user(repos), [], NOW).parts.find((p) => p.key === key)!.points;
  test("own commits this year count fully; 1-2 years half; older a quarter", () => {
    expect(pts([repo({ lastOwn: "2026-10-01T00:00:00Z" })], "projects")).toBe(4);
    expect(pts([repo({ lastOwn: "2025-06-01T00:00:00Z" })], "projects")).toBe(2);
    expect(pts([repo({ lastOwn: "2023-06-01T00:00:00Z" })], "projects")).toBe(1);
  });
  test("the person's own last commit wins over a later push by someone else", () =>
    expect(pts([repo({ pushedAt: "2026-12-01T00:00:00Z", lastOwn: "2024-01-01T00:00:00Z" })], "projects")).toBe(1));
  test("without own-commit data it falls back to the last push", () =>
    expect(pts([repo({ pushedAt: "2024-01-01T00:00:00Z" })], "projects")).toBe(1));
  test("live links age the same way", () =>
    expect(pts([repo({ homepageUrl: "https://x.dev", lastOwn: "2025-06-01T00:00:00Z" })], "shipping")).toBe(1));
  test("a live link counts with or without https://, and shows on the profile", () => {
    const site = (homepageUrl: string) => {
      const r = repo({ homepageUrl, lastOwn: "2026-11-01T00:00:00Z" });
      return [pts([r], "shipping"), topRepos(user([r]), 3, NOW).repos[0]!.homepage];
    };
    expect(site("https://x.dev")).toEqual([2, "https://x.dev"]);
    expect(site("my-app.vercel.app")).toEqual([2, "https://my-app.vercel.app/"]);
    expect(site(" www.my-app.in/start ")).toEqual([2, "https://www.my-app.in/start"]);
    for (const not of ["coming soon", "localhost:3000", "me@gmail.com", "javascript:alert(1)", "v1.0", ""]) expect(site(not)).toEqual([0, null]);
  });
  test("the cap still applies", () =>
    expect(pts(Array.from({ length: 12 }, (_, i) => repo({ name: `p${i}`, lastOwn: "2026-11-01T00:00:00Z" })), "projects")).toBe(28));
});

describe("outside PRs", () => {
  const pr = (repoName: string, add: number, title = "Add feature") => ({
    additions: add, deletions: 0, title, repository: { nameWithOwner: repoName, stargazerCount: 100, owner: { login: repoName.split("/")[0]! } },
  });
  test("is-a-dev/register and typo PRs don't count", () => {
    expect(isMeaningfulPR(pr("is-a-dev/register", 20))).toBe(false);
    expect(isMeaningfulPR(pr("sympy/sympy", 2))).toBe(false);
    expect(isMeaningfulPR(pr("sympy/sympy", 40, "Fix typo in docs"))).toBe(false);
    expect(isMeaningfulPR(pr("sympy/sympy", 40))).toBe(true);
    for (const t of ["Add my name", "Added my name to the list", "Add name", "Add name to contributors"]) expect(isMeaningfulPR(pr("sympy/sympy", 40, t))).toBe(false);
    for (const t of ["Add namespace support to the CLI", "feat: add named exports", "Added name validation to signup form", "Add name to the user model"]) expect(isMeaningfulPR(pr("sympy/sympy", 40, t))).toBe(true);
  });
  test("a PR that only changes READMEs doesn't count, whatever its title says", () => {
    const changed = (title: string, paths: string[], changedFiles = paths.length) => isMeaningfulPR({ ...pr("sympy/sympy", 40, title), changedFiles, files: { nodes: paths.map((path) => ({ path })) } });
    expect(changed("docs: rewrite the install steps", ["README.md"])).toBe(false);
    expect(changed("Add Hindi translation", ["README.hi.md", "docs/readme.rst", "packages/a/README"])).toBe(false);
    expect(changed("Update README and add retries", ["README.md", "src/retry.ts"])).toBe(true);
    expect(changed("Improve the docs", ["docs/guide.md"])).toBe(true);
    expect(changed("Parse READMEs", ["src/readme.ts", "src/readme-media.ts"])).toBe(true);
    // more files than were listed: the rest may be code
    expect(changed("Translate", Array.from({ length: 10 }, (_, i) => `docs/${i}/README.md`), 11)).toBe(true);
  });
  test("without the list of files, the title tells", () => {
    expect(isMeaningfulPR(pr("sympy/sympy", 40, "Update README.md"))).toBe(false);
    expect(isMeaningfulPR({ ...pr("sympy/sympy", 40, "Update README.md"), files: null })).toBe(false);
    expect(isMeaningfulPR({ ...pr("sympy/sympy", 40), files: null })).toBe(true);
  });
  test("PRs into a famous repo beat PRs into a friend's repo", () => {
    const u = user([]);
    const famous = githubScore(u, [pr("sympy/sympy", 50)], NOW).parts.find((p) => p.key === "outside")!.points;
    const friend = githubScore(u, [{ ...pr("bob/x", 50), repository: { nameWithOwner: "bob/x", stargazerCount: 0, owner: { login: "bob" } } }], NOW).parts.find((p) => p.key === "outside")!.points;
    expect(famous).toBeGreaterThan(friend);
  });
  test("self-merged team PRs count at 25% and add at most 8 points", () => {
    const u = user([]);
    const login = u.login;
    const team = (n: number) => Array.from({ length: n }, () => ({ ...pr("team/app", 50), mergedBy: { login } }));
    const out = (prs: ReturnType<typeof pr>[]) => githubScore(u, prs, NOW).parts.find((p) => p.key === "outside")!.points;
    const one = out(team(1));
    expect(one).toBeCloseTo(out([pr("team/app", 50)]) * 0.25, 1);
    expect(out(team(200))).toBe(8);
    expect(out([...team(200), ...Array.from({ length: 20 }, () => pr("sympy/sympy", 50))])).toBe(24);
  });
});

describe("github score", () => {
  test("parts are capped and total stays within 100", () => {
    const many = Array.from({ length: 40 }, (_, i) => repo({ name: `p${i}`, stargazerCount: 5000, homepageUrl: "https://x.dev" }));
    const s = githubScore(user(many), [], NOW);
    for (const p of s.parts) expect(p.points).toBeLessThanOrEqual(p.max);
    expect(s.total).toBeLessThanOrEqual(100);
  });
  test("private contributions count at 25%", () => {
    const pub = githubScore(user([]), [], NOW).parts.find((p) => p.key === "consistency")!.points;
    const priv = githubScore(
      user([], { contributionsCollection: { ...user([]).contributionsCollection, restrictedContributionsCount: 100 } }),
      [], NOW,
    ).parts.find((p) => p.key === "consistency")!.points;
    expect(priv).toBeCloseTo(pub * 0.25, 1);
  });
  test("every part, for someone whose commits were read", () => {
    const parts = githubScore(user([repo({ stargazerCount: 20 }), repo({ name: "site" })], { createdAt: "2025-10-01T00:00:00Z" }), [], NOW, {
      repos: [{ repo: "alice/app", days: ["2026-12-08", "2026-12-15"], excluded: {}, passRate: 1 }],
      otherDays: ["2026-11-10"], verifiedPrivateWeeks: ["2026-10-13"], starRate: { app: 0.5 }, fetchedAt: "",
    }).parts;
    expect(Object.fromEntries(parts.map((p) => [p.key, p.points]))).toEqual({ projects: 8, outside: 0, consistency: 2.9, impact: 6.2, breadth: 1.5, shipping: 0, tenure: 2 });
  });
});

describe("leetcode score", () => {
  const lc = (easy: number, med: number, hard: number, rating?: number, contests = 0) => ({
    user: {
      username: "alice", profile: { realName: "Alice", school: null, countryName: null, ranking: null }, githubUrl: null, linkedinUrl: null,
      submitStatsGlobal: { acSubmissionNum: [{ difficulty: "Easy", count: easy }, { difficulty: "Medium", count: med }, { difficulty: "Hard", count: hard }] },
    },
    contest: rating ? { rating, attendedContestsCount: contests, topPercentage: null } : null,
    recentAcTimestamps: [NOW / 1000 - 86400],
  });
  test("every part, with a rating", () =>
    expect(leetcodeScore(lc(10, 10, 10, 1900, 5), NOW).parts.map((p) => p.points)).toEqual([26.1, 20, 2.5, 5]));
  test("rating with under 3 contests counts at half", () => {
    const two = leetcodeScore(lc(10, 10, 0, 1900, 2), NOW).parts.find((p) => p.key === "rating")!.points;
    const five = leetcodeScore(lc(10, 10, 0, 1900, 5), NOW).parts.find((p) => p.key === "rating")!.points;
    expect(two).toBeCloseTo(five / 2, 1);
  });
});

describe("linking", () => {
  test("finds LeetCode usernames in READMEs and ignores reserved paths", () => {
    expect(findLeetCodeUsernames("see https://leetcode.com/u/alice_99/ and https://leetcode.com/problemset/")).toEqual(["alice_99"]);
    expect(findLeetCodeUsernames("![](https://leetcard.jacoblin.cool/bobcodes?theme=dark)")).toEqual(["bobcodes"]);
    expect(findLeetCodeUsernames("![](https://leetcode-badge.vercel.app/api/users/riya) ![](https://leetcode-stats-api.herokuapp.com/asha_1)")).toEqual(["riya", "asha_1"]);
    expect(findLeetCodeUsernames("![](https://leetcode-stats-six.vercel.app/api?username=dev-7&theme=dark) [mine](https://leetcode-clone.vercel.app/home)")).toEqual(["dev-7"]);
  });
  test("finds LinkedIn slugs", () => expect(findLinkedIn("https://www.linkedin.com/in/Alice-Das/")).toEqual(["alice-das"]));
  test("TIU detection excludes other Techno India colleges", () => {
    expect(tiuFromText("B.Tech @ Techno India University, Kolkata", "bio")).not.toBeNull();
    expect(tiuFromText("Techno Main Salt Lake, with friends at TIU, Kolkata", "bio")).toBeNull();
    expect(tiuFromText("Techno India College of Technology", "bio")).toBeNull();
    expect(tiuFromText("TIU, Salt Lake Sector V", "bio")).not.toBeNull();
  });
  test("seed-only link with nothing else is low confidence", () => {
    const c = linkGitHubLeetCode({ ghLogin: "alice", ghName: "Alice", ghLinkedIn: [], foundIn: "seed", lcUsername: "zzz", lcGithubUrl: null, lcLinkedinUrl: null, lcRealName: null });
    expect(c.confidence).toBe("low");
  });
  test("LeetCode linking back to the GitHub is high", () => {
    const c = linkGitHubLeetCode({ ghLogin: "alice", ghName: "Alice", ghLinkedIn: [], foundIn: "seed", lcUsername: "zzz", lcGithubUrl: "https://github.com/Alice", lcLinkedinUrl: null, lcRealName: null });
    expect(c.confidence).toBe("high");
  });
});

describe("snapshot", () => {
  const raw = (login: string, bio: string | null): PersonRaw => ({
    key: login, sources: ["test"], leetcode: [],
    github: { user: { ...user([repo({})]), login, bio }, prs: [], prTotal: 0, readmeLinks: { leetcode: [], linkedin: [] }, fetchedAt: "" },
  });
  test("only TIU-verified people are published", () => {
    const s = buildSnapshot([raw("alice", "Techno India University"), raw("bob", "IIT Kharagpur")], {}, [], NOW).snapshot;
    expect(s.people.map((p) => p.github)).toEqual(["alice"]);
  });
  test("a field that isn't in the schema never gets into it", () => {
    const real = stats.githubStats;
    const slip = spyOn(stats, "githubStats").mockImplementation((...a) => ({ ...real(...a), secret: "unlisted" }));
    const { snapshot } = buildSnapshot([raw("alice", "Techno India University")], {}, [], NOW);
    expect(slip).toHaveBeenCalled();
    slip.mockRestore();
    expect(snapshot.people[0]!.gh!.stats.calendarStart).toBeString();
    expect(JSON.stringify(snapshot)).not.toContain("unlisted");
  });
  test("manual confirmation publishes, suppress list removes", () => {
    const s = buildSnapshot([raw("alice", "Techno India University"), raw("bob", null)], { confirm_tiu: ["bob"] }, ["alice"], NOW).snapshot;
    expect(s.people.map((p) => p.github)).toEqual(["bob"]);
  });
  describe("someone who changed their GitHub username", () => {
    const entry = (login: string, fetchedAt: string, sources: string[], id = "U_same"): PersonRaw => {
      const r = raw(login, null);
      return { ...r, sources, github: { ...r.github!, user: { ...r.github!.user, id }, fetchedAt } };
    };
    const before = entry("old-name", "2026-12-01T00:00:00Z", ["confirmed:list"]);
    const after = entry("new-name", "2026-12-20T00:00:00Z", ["search"]);
    const other = entry("carol", "2026-12-10T00:00:00Z", ["confirmed:list"], "U_carol");
    test.each([["old entry first", [before, other, after]], ["new entry first", [after, other, before]]])("is listed once, by the new one (%s)", (_, people) => {
      const s = buildSnapshot(onePerAccount(people), {}, [], NOW).snapshot;
      expect(s.people.map((p) => p.github).sort()).toEqual(["carol", "new-name"]);
      expect(s.board.counts.rankedGithub).toBe(2);
    });
    test("everyone else stays as they were", () => {
      const [dan, eve] = ["lc:dan", "lc:eve"].map((key): PersonRaw => ({ key, sources: ["test"], leetcode: [] }));
      expect(onePerAccount([dan!, other, eve!])).toEqual([dan!, other, eve!]);
    });
  });
  test("X links never reach the snapshot; LinkedIn does", () => {
    const s = buildSnapshot([raw("alice", "Techno India University")], {}, [], NOW).snapshot;
    expect(JSON.stringify(s)).not.toContain("x.com");
    expect(s.people[0]!.linkedin).toContain("linkedin.com/in/alice-das");
  });
  test("PII guard throws on emails and phones", () => {
    const base = buildSnapshot([raw("alice", "Techno India University")], {}, [], NOW).snapshot;
    expect(() => assertNoPII({ ...base, people: [{ ...base.people[0]!, name: "alice@gmail.com" }] })).toThrow();
    expect(() => assertNoPII({ ...base, people: [{ ...base.people[0]!, name: "Alice 9876543210" }] })).toThrow();
  });
  describe("one person's private-looking details don't stop everyone's update", () => {
    const listed = (change: (u: PersonRaw["github"] & {}) => void, login = "alice") => {
      const r = raw(login, "Techno India University");
      change(r.github!);
      return buildSnapshot([r, raw("carol", "TIU Kolkata")], {}, [], NOW);
    };
    test.each(["Alice 9876543210", "alice@example.com", "Alice +91 98765 43210"])("in a name (%s): shown by username", (name) => {
      const { people } = listed((g) => (g.user.name = name)).snapshot;
      expect(people.find((p) => p.id === "alice")!.name).toBe("alice");
      expect(people).toHaveLength(2);
    });
    test("in a LinkedIn address or a website: left out", () => {
      const { people } = listed((g) => {
        g.user.socialAccounts.nodes = [{ provider: "LINKEDIN", url: "https://www.linkedin.com/in/alice-9876543210" }];
        g.user.websiteUrl = "https://alice.dev/9876543210";
      }).snapshot;
      expect(people.find((p) => p.id === "alice")).toMatchObject({ linkedin: null, website: null });
    });
    test("in a repo's name: that repo is left out", () => {
      const { people } = listed((g) => (g.user.repositories.nodes = [repo({ name: "9876543210" }), repo({ name: "notes" })])).snapshot;
      expect(people.find((p) => p.id === "alice")!.gh!.repos.map((r) => r.name)).toEqual(["notes"]);
    });
    test("in a username, which can't be left out: that person is, with their photo", () => {
      const { snapshot, ranks, avatarSources } = listed(() => {}, "alice-9876543210");
      expect(snapshot.people.map((p) => p.id)).toEqual(["carol"]);
      expect(snapshot.people[0]!.gh!.rank).toBe(1);
      expect(Object.keys(ranks)).toEqual(["carol"]);
      expect(avatarSources.map((a) => a.id)).toEqual(["carol"]);
    });
    test("a file host as a website is fine", () => {
      const { people } = listed((g) => (g.user.websiteUrl = "https://www.dropbox.com/scl/fi/abc/resume.pdf")).snapshot;
      expect(people.find((p) => p.id === "alice")!.website).toBe("https://www.dropbox.com/scl/fi/abc/resume.pdf");
    });
  });
  test("the higher score ranks first, then the older account", () => {
    const of = (login: string, o: Partial<GitHubUser>) => {
      const r = raw(login, "Techno India University");
      Object.assign(r.github!.user, o);
      return r;
    };
    // tenure is full after two years, so alice and older have the same score
    const people = [raw("alice", "Techno India University"), of("older", { createdAt: "2022-01-01T00:00:00Z" }), of("more", { repositories: { totalCount: 2, nodes: [repo({}), repo({ name: "site" })] } })];
    const s = buildSnapshot(people, {}, [], NOW).snapshot;
    expect(s.people.map((p) => [p.github, p.gh!.rank])).toEqual([["more", 1], ["older", 2], ["alice", 3]]);
  });
  test("LeetCode has its own ranks", () => {
    const solver = (login: string, hard: number) => {
      const r = raw(login, "Techno India University");
      r.leetcode.push({ username: login, foundIn: "bio", fetchedAt: "", data: {
        user: {
          username: login, profile: { realName: "Alice Das", school: null, countryName: null, ranking: null, userAvatar: null }, githubUrl: `https://github.com/${login}`, linkedinUrl: null,
          submitStatsGlobal: { acSubmissionNum: [{ difficulty: "Hard", count: hard }] },
        },
        contest: null, recentAcTimestamps: [NOW / 1000 - 86_400],
      } });
      return r;
    };
    const s = buildSnapshot([solver("alice", 1), solver("carol", 9)], {}, [], NOW).snapshot;
    expect(s.people.map((p) => [p.github, p.lc!.rank])).toEqual([["alice", 2], ["carol", 1]]);
  });
  test("past classes are ranked like everyone else", () => {
    const s = buildSnapshot([raw("alice", "Techno India University"), raw("dan", "Techno India University, class of 2023")], {}, [], NOW).snapshot;
    const dan = s.people.find((p) => p.github === "dan")!;
    expect(dan.classOf).toBe(2023);
    expect(dan.gh!.rank).not.toBeNull();
    expect(s.people.map((p) => p.gh?.rank).sort()).toEqual([1, 2]);
  });
  test("a confirmed seed publishes someone whose profile doesn't say TIU; a plain seed doesn't", () => {
    const ev = { ...raw("erin", null), sources: ["seed:list", "confirmed:list"] };
    const plain = { ...raw("frank", null), sources: ["seed:list"] };
    expect(buildSnapshot([ev, plain], {}, [], NOW).snapshot.people.map((p) => p.github)).toEqual(["erin"]);
  });
  test("portfolio comes from the GitHub website field, socials dropped", () => {
    const withSite = (w: string) => {
      const r = raw("alice", "Techno India University");
      r.github!.user.websiteUrl = w;
      return buildSnapshot([r], {}, [], NOW).snapshot.people[0]!.website;
    };
    expect(withSite("alice.dev")).toBe("https://alice.dev");
    expect(withSite("https://x.com/alice")).toBeNull();
  });
  test("a hand-set class overrides detection", () => {
    const s = buildSnapshot([raw("dan", "Techno India University, class of 2023")], { class_of: { dan: 2028 } }, [], NOW).snapshot;
    expect(s.people[0]!.classOf).toBe(2028);
  });
});

describe("snapshot v2", () => {
  const raw = (login: string, bio: string | null): PersonRaw => ({
    key: login,
    sources: [],
    leetcode: [],
    github: { user: { ...user([repo({})]), login, bio }, prs: [], prTotal: 0, readmeLinks: { leetcode: [], linkedin: [] }, fetchedAt: "" },
  });
  test("validates against the schema and carries stats", () => {
    const s = buildSnapshot([raw("alice", "Techno India University")], {}, [], NOW).snapshot;
    expect(s.schema).toBe(2);
    const a = s.people[0]!;
    expect(a.gh!.stats.weekly).toHaveLength(52);
    expect(a.gh!.stats.daily).toHaveLength(35);
    expect(a.gh!.stats.calendar).toHaveLength(371);
    expect(a.gh!.why.length).toBeGreaterThan(0);
    expect(a.avatar).toBe(false);
    expect(s.board.counts.rankedGithub).toBe(1);
  });
  test("movement compares with the snapshot a week earlier; new people are marked", () => {
    const today = new Date(NOW).toISOString().slice(0, 10);
    const weekAgo = new Date(NOW - 8 * 86_400_000).toISOString().slice(0, 10);
    const yesterday = new Date(NOW - 86_400_000).toISOString().slice(0, 10);
    const history: History = [
      { date: weekAgo, ranks: { bob: [1, null], gone: [2, null], alice: [3, null] } },
      { date: yesterday, ranks: { alice: [1, null], bob: [2, null] } },
    ];
    const s = buildSnapshot([raw("alice", "Techno India University"), raw("bob", "Techno India University"), raw("carol", "TIU Kolkata")], {}, [], NOW, history).snapshot;
    const a = s.people.find((p) => p.id === "alice")!;
    const c = s.people.find((p) => p.id === "carol")!;
    const bob = s.people.find((p) => p.id === "bob")!;
    expect(a.gh!.move.d7).toBe(2 - (a.gh!.rank! < bob.gh!.rank! ? 1 : 2)); // against bob alone: "gone" left, carol is new
    expect(a.gh!.move.isNew).toBe(false);
    expect(c.gh!.move.isNew).toBe(true);
    expect(a.gh!.history.at(-1)).toEqual([today, a.gh!.rank!]);
  });
  // the person contributed on one day in each of these weeks (counted back from now)
  const built = (login: string, ...weeks: number[]): PersonRaw => {
    const r = raw(login, "Techno India University");
    const contributionDays = weeks.map((w) => ({ contributionCount: 3, date: new Date(NOW - w * 7 * 86_400_000).toISOString().slice(0, 10) }));
    r.github!.user.contributionsCollection = { restrictedContributionsCount: 0, contributionCalendar: { totalContributions: 3, weeks: [{ contributionDays }] } };
    return r;
  };
  test("built in fewer than 3 of the last 12 weeks: listed with a score, but no rank, and not counted on the board", () => {
    const { snapshot: s, ranks } = buildSnapshot([built("old", 1, 2, 13), built("alice", 1, 6, 11)], {}, [], NOW);
    const old = s.people.find((p) => p.id === "old")!;
    expect(old.gh!.rank).toBeNull();
    expect(old.gh!.score).toBeGreaterThan(0);
    expect(old.gh!.move.isNew).toBe(false);
    expect(s.people.find((p) => p.id === "alice")!.gh!.rank).toBe(1);
    expect(s.board.counts).toMatchObject({ listed: 2, rankedGithub: 1 });
    expect(Object.values(s.board.levels.github).reduce((a, b) => a + b, 0)).toBe(1);
    expect(ranks.old).toEqual([null, null]);
  });
  test("four busy days in two weeks are two weeks", () => {
    const p = built("alice", 2);
    const sunday = Date.parse("2026-11-29");
    p.github!.user.contributionsCollection.contributionCalendar.weeks = [{ contributionDays: [0, 3, 6, 13].map((d) => ({ contributionCount: 9, date: new Date(sunday + d * 86_400_000).toISOString().slice(0, 10) })) }];
    expect(buildSnapshot([p], {}, [], Date.parse("2026-12-17T12:00:00Z")).snapshot.people[0]!.gh!.rank).toBeNull();
  });
  test("a verified private week counts towards a claimed person's three", () => {
    const p = built("alice", 4, 5);
    expect(buildSnapshot([p], {}, [], NOW).snapshot.people[0]!.gh!.rank).toBeNull();
    p.github!.activity = { repos: [], otherDays: [], starRate: {}, fetchedAt: "", verifiedPrivateWeeks: ["2026-12-06"] };
    expect(buildSnapshot([p], {}, [], NOW).snapshot.people[0]!.gh!.rank).toBe(1);
  });
  test("people who left the board move nobody up", () => {
    const weekAgo = new Date(NOW - 8 * 86_400_000).toISOString().slice(0, 10);
    const history = [{ date: weekAgo, ranks: { old: [1, null] as [number, null], alice: [2, null] as [number, null] } }];
    const s = buildSnapshot([built("old", 13), raw("alice", "Techno India University")], {}, [], NOW, history).snapshot;
    expect(s.people.find((p) => p.id === "alice")!.gh!.move.d7).toBe(0);
  });
  test("people who joined the board push nobody down, on the arrows or the chart", () => {
    const weekAgo = new Date(NOW - 8 * 86_400_000).toISOString().slice(0, 10);
    const all = ["ann", "ben", "cat", "dan", "eve", "fay"].map((l) => raw(l, "Techno India University"));
    const today = buildSnapshot(all, {}, [], NOW).ranks;
    const order = Object.keys(today).sort((a, b) => today[a]![0]! - today[b]![0]!);
    // a week ago only the last two of today's six were there, the other way round
    const [fifth, sixth] = [order[4]!, order[5]!];
    const history = [{ date: weekAgo, ranks: { [sixth]: [1, null] as [number, null], [fifth]: [2, null] as [number, null] } }];
    const s = buildSnapshot(all, {}, [], NOW, history).snapshot;
    const gh = (id: string) => s.people.find((p) => p.id === id)!.gh!;
    expect([gh(fifth).move.d7, gh(sixth).move.d7]).toEqual([1, -1]);
    expect(gh(fifth).history.map(([, r]) => r)).toEqual([6, 5]);
    expect(gh(order[0]!).move.d7).toBeNull();
  });
  test("a second run on the same day marks nobody as new", () => {
    const today = new Date(NOW).toISOString().slice(0, 10);
    const history = [{ date: today, ranks: { alice: [1, null] as [number, null] } }];
    const s = buildSnapshot([raw("alice", "Techno India University"), raw("carol", "TIU Kolkata")], {}, [], NOW, history).snapshot;
    expect(s.people.every((p) => !p.gh!.move.isNew)).toBe(true);
  });
  test("marking who has a photo gives the snapshot that scoring everyone with the photos gives, to the byte", () => {
    // claimed, joined from elsewhere, hidden, taken off by hand, resting and plain
    const people = ["ann", "ben", "cat", "dan", "eve", "fay"].map((l, i) => {
      const p = l === "eve" ? built(l, 13) : raw(l, l === "ben" ? null : "Techno India University");
      p.github!.user.id = `U_${l}`;
      p.github!.user.repositories.nodes = [repo({ stargazerCount: i })];
      return p;
    });
    const manual = { joined: ["U_ben"], reject_tiu: ["dan"], year: { ann: "3rd year" } };
    const claimed = new Map([["U_ann", { linkedin: null }], ["U_ben", { linkedin: null, elsewhere: true }]]);
    const days = [40, 8, 1].map((d) => ({ date: new Date(NOW - d * 86_400_000).toISOString().slice(0, 10), ranks: { fay: [1, null], cat: [2, null], ann: [3, null] } as Record<string, [number | null, number | null]> }));
    const score = (photos: Set<string>) => buildSnapshot(people, manual, ["cat"], NOW, structuredClone(days), photos, claimed);
    expect(score(new Set()).snapshot.people.map((p) => p.id).sort()).toEqual(["ann", "ben", "eve", "fay"]);
    for (const photos of [[], ["ann"], ["ben", "eve", "cat", "nobody"], ["ann", "ben", "eve", "fay"]].map((ids) => new Set(ids))) {
      const once = score(new Set());
      markPhotos(once.snapshot, photos);
      expect(JSON.stringify(once)).toBe(JSON.stringify(score(photos)));
    }
  });
  test("history files hold ids and ranks only", () => {
    const { ranks } = buildSnapshot([raw("alice", "Techno India University")], {}, [], NOW);
    expect(ranks).toEqual({ alice: [1, null] });
  });
});

describe("stats", () => {
  test("streaks: today empty does not break the current streak", () => {
    expect(streaks([1, 1, 0, 2, 3, 4, 0])).toEqual({ longest: 3, current: 3 });
    expect(streaks([0, 0])).toEqual({ longest: 0, current: 0 });
  });
  test("why names the part carrying the score", () => {
    expect(why([{ key: "projects", points: 20, max: 28, detail: "5 repos pass" }, { key: "outside", points: 4, max: 24, detail: "2 merged PRs into other people's repos" }])).toBe("5 projects that count");
    // equally full: the more telling part wins
    expect(why([{ key: "projects", points: 28, max: 28, detail: "40 repos pass" }, { key: "outside", points: 24, max: 24, detail: "91 merged PRs" }])).toBe("91 PRs merged into other repos");
    expect(why([])).toBe("Just getting started");
    // never zero of something
    const weeks = { key: "consistency", points: 4, max: 16, detail: "built in public in 0 of the last 52 weeks; 13 more weeks with only private or uncounted work (25% each)" };
    expect(why([weeks])).toBe("Just getting started");
    expect(why([weeks, { key: "impact", points: 3.6, max: 16, detail: "0 stars, 3 forks on own repos" }])).toBe("3 forks of own repos");
  });
});

test("BQ curve: anchors, monotone, bounded", () => {
  expect([0, 10, 25, 50, 75, 100].map(bq)).toEqual([0, 4, 6, 8, 9, 10]);
  expect(bq(68.3)).toBe(8.7);
  expect(bq(4.3)).toBe(1.7);
  expect(bq(150)).toBe(10);
  for (let p = 0; p < 100; p++) expect(bq(p + 1)).toBeGreaterThanOrEqual(bq(p));
});

test("levels", () => {
  expect(level(80)).toBe("Top");
  expect(level(5)).toBe("Newcomer");
});

describe("portfolio url", () => {
  test("keeps personal sites, drops socials and junk", () => {
    expect(portfolioUrl("http://www.alice.dev/?ref=gh")).toBe("https://www.alice.dev");
    expect(portfolioUrl("alice.github.io/portfolio")).toBe("https://alice.github.io/portfolio");
    expect(portfolioUrl("alice.vercel.app")).toBe("https://alice.vercel.app");
    for (const bad of ["https://instagram.com/a", "twitter.com/a", "https://www.linkedin.com/in/a", "github.com/alice", "linktr.ee/a", "a@b.com", "localhost:3000", "", null])
      expect(portfolioUrl(bad)).toBeNull();
  });
});

describe("graduating class", () => {
  const cls = (bio: string) => classFromText([bio]).classOf;
  test("year ranges and 'class of'", () => {
    expect(cls("B.Tech CSE, TIU 2019-2023")).toBe(2023);
    expect(cls("B.Tech CSE @ TIU (2024-2028)")).toBe(2028);
    expect(cls("batch of 2027")).toBe(2027);
  });
  test("short years: TIU'30 and CSE'26", () => {
    expect(cls("B.Tech CSE - Techno India University’30 | Exploring Full-Stack")).toBe(2030);
    expect(cls("Techno India University B.tech,CSE'26")).toBe(2026);
  });
  test("school years in a README don't count", () => {
    expect(cls("Higher secondary 2018-2020. Building things.")).toBeNull();
  });
});

test("LinkedIn links left as template placeholders are ignored", () => {
  expect(findLinkedIn("https://www.linkedin.com/in/your-link and linkedin.com/in/your-username/")).toEqual([]);
  expect(findLinkedIn("https://www.linkedin.com/in/yourik-das")).toEqual(["yourik-das"]);
});

test("malformed percent-encoding in a LinkedIn URL is skipped instead of throwing", () => {
  expect(findLinkedIn("https://www.linkedin.com/in/alice%ZZ and https://www.linkedin.com/in/bob%2")).toEqual([]);
  expect(findLinkedIn("https://www.linkedin.com/in/bad%E0%A4%A https://www.linkedin.com/in/alice-das/")).toEqual(["alice-das"]);
  expect(findLinkedIn("https://www.linkedin.com/in/jos%C3%A9-das")).toEqual(["josé-das"]);
});

describe("dataTime", () => {
  const at = (h: number) => new Date(Date.UTC(2026, 11, 24, h)).toISOString();
  test("is the full fetch, not the few people refreshed since or left over from before", () => {
    const sync = Array.from({ length: 95 }, () => at(5));
    expect(dataTime([...sync, at(9), at(9), at(9), at(1), at(1)], 0)).toBe(at(5));
  });
  test("stays old while much of the data is", () => {
    expect(dataTime([...Array(30).fill(at(2)), ...Array(70).fill(at(9))], 0)).toBe(at(2));
  });
  test("falls back to now with nothing fetched", () => {
    expect(dataTime([undefined], Date.parse(at(3)))).toBe(at(3));
  });
});
