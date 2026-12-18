// Scoring, as published in docs/SCORING.md. Pure functions so every rule is unit-tested.
import type { GitHubUser, PullRequest, Repo } from "./sources/github";
import type { LeetCodeData } from "./sources/leetcode";

export const SCORING_VERSION = "0.2";

/**
 * BQ (Builder Quotient): points out of 100 read on a 10-point curve, so the number means what students expect
 * from a 10-point scale: about 6 is real, steady work, 8+ is great, 9+ is rare. Anchors: 10 points = 4,
 * 25 = 6, 50 = 8, 75 = 9, 100 = 10, straight lines between. The level bands sit on the same anchors.
 */
const BQ_ANCHORS: [number, number][] = [
  [0, 0],
  [10, 4],
  [25, 6],
  [50, 8],
  [75, 9],
  [100, 10],
];
export function bq(points: number): number {
  const p = Math.min(100, Math.max(0, points));
  for (let i = 1; i < BQ_ANCHORS.length; i++) {
    const [x0, y0] = BQ_ANCHORS[i - 1]!;
    const [x1, y1] = BQ_ANCHORS[i]!;
    if (p <= x1) return Math.round((y0 + ((p - x0) / (x1 - x0)) * (y1 - y0)) * 10) / 10;
  }
  return 10;
}

/** "1 repo", "3 repos" */
export const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-IN")} ${n === 1 ? one : many}`;

const DAY = 86_400_000;
const log = (x: number) => Math.log10(1 + Math.max(0, x));
const cap = (x: number, c: number) => Math.min(c, Math.max(0, x));
const round1 = (x: number) => Math.round(x * 10) / 10;

export type Part = { key: string; label: string; points: number; max: number; detail: string };
export type Score = { total: number; parts: Part[]; flags: string[] };

// Template / tutorial clones (filter 4)
const TEMPLATE_RE =
  /^(todo|to-do|portfolio|my-portfolio|calculator|weather-app|tic-?tac-?toe|apna-?college|namaste-?react|hello-?world|test|demo|practice|first|learning|landing-page|netflix-clone|amazon-clone|spotify-clone|youtube-clone)(?:[-_].*)?$/i;

export function isProject(r: Repo): { ok: boolean; why: string } {
  const commits = r.defaultBranchRef?.target?.history?.totalCount ?? 0;
  if (r.isFork) return commits >= 10 ? { ok: true, why: "fork with 10+ own commits" } : { ok: false, why: "fork" };
  if (commits < 5) return { ok: false, why: "fewer than 5 commits by the owner" };
  if ((r.diskUsage ?? 0) < 30) return { ok: false, why: "under 30 KB" };
  // "spread over at least 2 days": first push vs last push on the same day means a one-sitting dump
  if (r.pushedAt && Math.abs(Date.parse(r.pushedAt) - Date.parse(r.createdAt)) < DAY)
    return { ok: false, why: "all work landed on one day" };
  if (TEMPLATE_RE.test(r.name) && commits < 20) return { ok: false, why: "tutorial/template repo under 20 commits" };
  return { ok: true, why: "counts" };
}

const TRIVIAL_REPOS = new Set(["is-a-dev/register", "firstcontributions/first-contributions", "eddiehubcommunity/hacktoberfest", "js-org/js.org"]);

export function isMeaningfulPR(pr: PullRequest): boolean {
  if (TRIVIAL_REPOS.has(pr.repository.nameWithOwner.toLowerCase())) return false;
  if (pr.additions + pr.deletions < 5) return false;
  if (/^(fix(ed)? )?typo|^update readme|add(ed)? (my )?name/i.test(pr.title)) return false;
  return true;
}

export function githubScore(u: GitHubUser, prs: PullRequest[], now = Date.now()): Score {
  const flags: string[] = [];
  const projects = u.repositories.nodes.filter((r) => isProject(r).ok);

  // Projects (cap 28)
  const pProjects = cap(projects.length * 4, 28);

  // Outside contributions (cap 24): each meaningful merged PR into someone else's repo, weighted by that repo's stars
  const outside = prs.filter((p) => p.repository.owner.login.toLowerCase() !== u.login.toLowerCase() && isMeaningfulPR(p));
  const prWeight = outside.reduce((s, p) => s + 1 + log(p.repository.stargazerCount), 0);
  const pOutside = cap(prWeight * 2, 24);

  // Consistency (cap 16): active weeks in the last 52, with private contributions at 25%
  const cal = u.contributionsCollection.contributionCalendar;
  const total = cal.totalContributions;
  const priv = u.contributionsCollection.restrictedContributionsCount;
  const publicShare = total > 0 ? (total - priv + 0.25 * priv) / total : 1;
  const days = cal.weeks.flatMap((w) => w.contributionDays);
  const counts = days.map((d) => d.contributionCount).filter((c) => c > 0).sort((a, b) => a - b);
  const median = counts.length ? counts[Math.floor(counts.length / 2)]! : 0;
  if (median > 0 && counts.some((c) => c > 50 * median)) flags.push("contribution spike capped");
  const activeWeeks = cal.weeks.filter((w) => w.contributionDays.some((d) => d.contributionCount > 0)).length;
  const pConsistency = cap((activeWeeks / 52) * 16 * publicShare, 16);

  // Impact (cap 16): stars + forks on own non-fork repos
  const own = u.repositories.nodes.filter((r) => !r.isFork);
  const stars = own.reduce((s, r) => s + r.stargazerCount, 0);
  const forks = own.reduce((s, r) => s + r.forkCount, 0);
  const pImpact = cap(log(stars + forks) * 6, 16);

  // Breadth (cap 6): languages with real code across counted projects
  const langs = new Set(projects.flatMap((r) => r.languages.edges.filter((e) => e.size > 5_000).map((e) => e.node.name)));
  const pBreadth = cap(langs.size * 1.5, 6);

  // Shipping (cap 6): counted projects with a homepage link
  const shipped = projects.filter((r) => r.homepageUrl && /^https?:\/\//.test(r.homepageUrl)).length;
  const pShipping = cap(shipped * 2, 6);

  // Tenure (cap 4)
  const months = (now - Date.parse(u.createdAt)) / (30 * DAY);
  const pTenure = cap(Math.floor(months / 6), 4);

  const parts: Part[] = [
    { key: "projects", label: "Projects", points: pProjects, max: 28, detail: `${count(projects.length, "repo")} ${projects.length === 1 ? "passes" : "pass"} the project filter` },
    { key: "outside", label: "Outside contributions", points: pOutside, max: 24, detail: `${count(outside.length, "merged PR")} into other people's repos` },
    { key: "consistency", label: "Consistency", points: pConsistency, max: 16, detail: `active in ${activeWeeks} of the last 52 weeks${total > 0 && priv / total > 0.05 ? `; ${Math.round((priv / total) * 100)}% of contributions are private and count at 25%` : ""}` },
    { key: "impact", label: "Impact", points: pImpact, max: 16, detail: `${count(stars, "star")}, ${count(forks, "fork")} on own repos` },
    { key: "breadth", label: "Breadth", points: pBreadth, max: 6, detail: `${count(langs.size, "language")} with real code` },
    { key: "shipping", label: "Shipping", points: pShipping, max: 6, detail: `${count(shipped, "project")} with a live link` },
    { key: "tenure", label: "Tenure", points: pTenure, max: 4, detail: months < 12 ? `account ${count(Math.floor(months), "month")} old` : `account ${count(Math.floor(months / 12), "year")} old` },
  ].map((p) => ({ ...p, points: round1(p.points) }));
  return { total: round1(parts.reduce((s, p) => s + p.points, 0)), parts, flags };
}

export function leetcodeScore(d: LeetCodeData, now = Date.now()): Score {
  const flags: string[] = [];
  const n = (k: string) => d.user.submitStatsGlobal.acSubmissionNum.find((x) => x.difficulty === k)?.count ?? 0;
  const easy = n("Easy"), med = n("Medium"), hard = n("Hard");
  const weighted = easy + 3 * med + 6 * hard;
  const pSolved = cap(log(weighted) * 13, 45);

  const c = d.contest;
  let pRating = 0;
  if (c && c.attendedContestsCount > 0) {
    pRating = cap(((c.rating - 1400) / 1000) * 40, 40);
    if (c.attendedContestsCount < 3) {
      pRating /= 2;
      flags.push("fewer than 3 contests: rating at half weight");
    }
  }
  const pContests = cap((c?.attendedContestsCount ?? 0) / 2, 10);
  const recent = d.recentAcTimestamps.some((t) => now - t * 1000 < 90 * DAY);
  const pRecency = recent ? 5 : 0;

  const parts: Part[] = [
    { key: "solved", label: "Problems solved", points: pSolved, max: 45, detail: `${easy} easy, ${med} medium, ${hard} hard` },
    { key: "rating", label: "Contest rating", points: pRating, max: 40, detail: c ? `rating ${Math.round(c.rating)}` : "no contests" },
    { key: "contests", label: "Contests", points: pContests, max: 10, detail: count(c?.attendedContestsCount ?? 0, "contest") },
    { key: "recency", label: "Recency", points: pRecency, max: 5, detail: recent ? "solved something in the last 90 days" : "nothing in the last 90 days" },
  ].map((p) => ({ ...p, points: round1(p.points) }));
  return { total: round1(parts.reduce((s, p) => s + p.points, 0)), parts, flags };
}

export function levelKey(score: number): "newcomer" | "starting" | "builder" | "strong" | "top" {
  if (score >= 75) return "top";
  if (score >= 50) return "strong";
  if (score >= 25) return "builder";
  if (score >= 10) return "starting";
  return "newcomer";
}

export function level(score: number): string {
  if (score >= 75) return "Top";
  if (score >= 50) return "Strong";
  if (score >= 25) return "Builder";
  if (score >= 10) return "Getting started";
  return "Newcomer";
}
