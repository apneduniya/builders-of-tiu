// Scoring, as published in docs/SCORING.md. Pure functions so every rule is unit-tested.
import { leetcodeActive } from "./active";
import { buildWeeks, provenDays, weekIndex } from "./activity";
import type { Activity, GitHubUser, PullRequest, Repo } from "./sources/github";
import type { LeetCodeData } from "./sources/leetcode";
import { siteLink } from "./submitted";

export const SCORING_VERSION = "0.5.7";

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

/** `why` is read by the repo's owner on their own profile, after "Doesn't count yet:" (stats.ts). */
export function isProject(r: Repo): { ok: boolean; why: string } {
  const commits = r.defaultBranchRef?.target?.history?.totalCount ?? 0;
  if (r.isFork) return commits >= 10 ? { ok: true, why: "fork with 10+ own commits" } : { ok: false, why: "fork" };
  if (commits < 5) return { ok: false, why: `${commits} of 5 commits from your GitHub account` };
  if ((r.diskUsage ?? 0) < 30) return { ok: false, why: "less than 30 KB of files" };
  // 24 hours from creating the repo to the last push, so no time zone matters; less means a one-sitting dump
  if (r.pushedAt && Math.abs(Date.parse(r.pushedAt) - Date.parse(r.createdAt)) < DAY)
    return { ok: false, why: "last push less than 24 hours after you created it" };
  if (TEMPLATE_RE.test(r.name) && commits < 20) return { ok: false, why: `named like a tutorial, so ${commits} of 20 commits` };
  return { ok: true, why: "counts" };
}

const TRIVIAL_REPOS = new Set(["is-a-dev/register", "firstcontributions/first-contributions", "eddiehubcommunity/hacktoberfest", "js-org/js.org"]);

/** The repo's owner account was at least 90 days old when the PR was opened (ADR 0006). */
function ownerEstablished(pr: PullRequest): boolean {
  const owner = pr.repository.owner.createdAt;
  return !(owner && pr.createdAt && Date.parse(pr.createdAt) - Date.parse(owner) < 90 * DAY);
}

const selfMerged = (pr: PullRequest, author: string) => !!pr.mergedBy && pr.mergedBy.login.toLowerCase() === author.toLowerCase();

/** Merged by someone else, into a repo whose owner account was at least 90 days old when the PR was opened (ADR 0006). */
export function isAcceptedByOthers(pr: PullRequest, author: string): boolean {
  return !selfMerged(pr, author) && ownerEstablished(pr);
}

/** Self-merged into an established repo the author doesn't own, e.g. a team or org repo: counts at reduced weight (ADR 0006). */
export function isSelfMergedTeamPR(pr: PullRequest, author: string): boolean {
  return selfMerged(pr, author) && ownerEstablished(pr);
}

/** Weight of a self-merged team PR, and the most points they can add to Outside contributions. */
export const TEAM_PR_WEIGHT = 0.25;
export const TEAM_PR_CAP = 8;

/** The person's own last commit on the repo's default branch, else the last push (ADR 0007). A commit can carry a date that is
 *  still to come; it is never later than the last push. */
export function lastOwnCommit(r: Repo): string {
  const own = r.defaultBranchRef?.target?.history?.nodes?.[0]?.committedDate;
  if (own && r.pushedAt && Date.parse(own) > Date.parse(r.pushedAt)) return r.pushedAt;
  return own ?? r.pushedAt ?? r.createdAt;
}

/** Projects and live links age: full credit with own commits in the last 12 months, half within 24, a quarter after (ADR 0007). */
export function recency(r: Repo, now = Date.now()): 1 | 0.5 | 0.25 {
  const months = (now - Date.parse(lastOwnCommit(r))) / (30 * DAY);
  return months <= 12 ? 1 : months <= 24 ? 0.5 : 0.25;
}

const README = /(^|\/)readme(([._-][\w-]+)*\.(md|mdx|markdown|rst|txt|adoc|org))?$/i;

/** Every file it changed is a README. Without the list of files, the title has to tell. */
function isReadmeOnly(pr: PullRequest): boolean {
  const files = pr.files?.nodes;
  if (!files?.length) return /^update readme/i.test(pr.title);
  return (pr.changedFiles ?? files.length) <= files.length && files.every((f) => README.test(f.path));
}

export function isMeaningfulPR(pr: PullRequest): boolean {
  if (TRIVIAL_REPOS.has(pr.repository.nameWithOwner.toLowerCase())) return false;
  if (pr.additions + pr.deletions < 5) return false;
  if (/^(fix(ed)? )?typo|\badd(ed)? (my name\b|name(\W*$| to\b.*\b(list|readme|contributors?)\b))/i.test(pr.title)) return false;
  return !isReadmeOnly(pr);
}

export function githubScore(u: GitHubUser, prs: PullRequest[], now = Date.now(), activity?: Activity): Score {
  const flags: string[] = [];
  const projects = u.repositories.nodes.filter((r) => isProject(r).ok);

  // Projects (cap 28)
  const pProjects = cap(projects.reduce((sum, r) => sum + 4 * recency(r, now), 0), 28);
  const recent = projects.filter((r) => recency(r, now) === 1).length;

  // Outside contributions (cap 24): each meaningful merged PR into someone else's repo, weighted by that repo's stars
  const outside = prs.filter((p) => p.repository.owner.login.toLowerCase() !== u.login.toLowerCase() && isMeaningfulPR(p) && isAcceptedByOthers(p, u.login));
  const prWeight = outside.reduce((s, p) => s + 1 + log(p.repository.stargazerCount), 0);
  // Self-merged PRs into team or org repos count at 25%, adding at most 8 points
  const team = prs.filter((p) => p.repository.owner.login.toLowerCase() !== u.login.toLowerCase() && isMeaningfulPR(p) && isSelfMergedTeamPR(p, u.login));
  const teamWeight = team.reduce((s, p) => s + 1 + log(p.repository.stargazerCount), 0);
  const pOutside = cap(prWeight * 2 + Math.min(teamWeight * 2 * TEAM_PR_WEIGHT, TEAM_PR_CAP), 24);

  // Consistency (cap 16): weeks with public building count fully, weeks with only private or uncountable activity 25% (ADR 0006)
  const cal = u.contributionsCollection.contributionCalendar;
  const total = cal.totalContributions;
  const priv = u.contributionsCollection.restrictedContributionsCount;
  const weeks52 = cal.weeks.slice(-52);
  const windowStart = weeks52[0]?.contributionDays[0]?.date ?? new Date(now - 364 * DAY).toISOString().slice(0, 10);
  const days = cal.weeks.flatMap((w) => w.contributionDays);
  const counts = days.map((d) => d.contributionCount).filter((c) => c > 0).sort((a, b) => a - b);
  const median = counts.length ? counts[Math.floor(counts.length / 2)]! : 0;
  if (median > 0 && counts.some((c) => c > 50 * median)) flags.push("contribution spike capped");
  const proven = new Set(provenDays(days, activity?.repos));
  const activeIdx = new Set(
    weeks52.flatMap((w) => (w.contributionDays.some((d) => proven.has(d.date)) ? [weekIndex(w.contributionDays[0]!.date, windowStart)] : [])).filter((i): i is number => i !== null),
  );
  let pConsistency: number;
  let consistencyDetail: string;
  let notCounted = 0;
  if (activity) {
    const publicDays = [...activity.repos.flatMap((r) => r.days), ...activity.otherDays];
    const bw = buildWeeks(publicDays, activeIdx, windowStart, activity.verifiedPrivateWeeks);
    pConsistency = bw.points;
    notCounted = activity.repos.reduce((s, r) => s + Object.values(r.excluded).reduce((a, n) => a + (n ?? 0), 0), 0);
    const moved = activity.repos.reduce((s, r) => s + (r.moved ?? 0), 0);
    consistencyDetail = `built in public in ${bw.publicWeeks} of the last 52 weeks${bw.verifiedPrivateWeeks ? `; ${count(bw.verifiedPrivateWeeks, "verified private week")} (75% each)` : ""}${bw.privateOnlyWeeks ? `; ${count(bw.privateOnlyWeeks, "more week")} with only private or uncounted work (25% each)` : ""}${notCounted ? `; ${count(notCounted, "small or automated commit")} not counted` : ""}${moved ? `; ${count(moved, "commit")} counted when pushed, not when dated` : ""}`;
    // Flag only automation signals; one- and two-line edits are normal and never flagged
    const automated = activity.repos.reduce((s, r) => s + (r.excluded.bot ?? 0) + (r.excluded.profile ?? 0) + (r.excluded.repeated ?? 0) + (r.excluded.early ?? 0), 0);
    if (automated >= 30) flags.push(`${automated} automated commits not counted`);
  } else {
    // no activity data (fetch failed): v0.2 rule as a fallback
    const publicShare = total > 0 ? (total - priv + 0.25 * priv) / total : 1;
    pConsistency = cap((activeIdx.size / 52) * 16 * publicShare, 16);
    consistencyDetail = `active in ${activeIdx.size} of the last 52 weeks`;
  }

  // Impact (cap 16): stars + forks on own non-fork repos
  const own = u.repositories.nodes.filter((r) => !r.isFork);
  // stars from throwaway accounts (under 90 days old when starring, no repos) don't count (ADR 0006)
  const stars = Math.round(own.reduce((s, r) => s + r.stargazerCount * (activity?.starRate[r.name] ?? 1), 0));
  const forks = own.reduce((s, r) => s + r.forkCount, 0);
  const pImpact = cap(log(stars + forks) * 6, 16);

  // Breadth (cap 6): languages with real code across counted projects
  const langs = new Set(projects.flatMap((r) => r.languages.edges.filter((e) => e.size > 5_000).map((e) => e.node.name)));
  const pBreadth = cap(langs.size * 1.5, 6);

  // Shipping (cap 6): counted projects with a homepage link
  const shippedRepos = projects.filter((r) => siteLink(r.homepageUrl));
  const shipped = shippedRepos.length;
  const pShipping = cap(shippedRepos.reduce((sum, r) => sum + 2 * recency(r, now), 0), 6);

  // Tenure (cap 4)
  const months = (now - Date.parse(u.createdAt)) / (30 * DAY);
  const pTenure = cap(Math.floor(months / 6), 4);

  const parts: Part[] = [
    { key: "projects", label: "Projects", points: pProjects, max: 28, detail: `${count(projects.length, "repo")} ${projects.length === 1 ? "passes" : "pass"} the project filter${projects.length ? `; ${recent} with own commits in the last year (older ones count half, then a quarter)` : ""}` },
    { key: "outside", label: "Outside contributions", points: pOutside, max: 24, detail: `${count(outside.length, "merged PR")} into other people's repos${team.length ? `; ${count(team.length, "self-merged PR")} into team repos (25% each)` : ""}` },
    { key: "consistency", label: "Consistency", points: pConsistency, max: 16, detail: consistencyDetail },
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
  const recent = leetcodeActive(d, now);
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
