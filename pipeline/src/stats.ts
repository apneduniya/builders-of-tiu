// Derived, display-only numbers for the site. Pure functions over fetched data; no scoring here.
import type { GitHubBoard } from "./schema";
import type { GitHubUser, PullRequest, Repo } from "./sources/github";
import { count, isAcceptedByOthers, isMeaningfulPR, isProject, recency } from "./score";
import { siteLink } from "./submitted";

const DAY = 86_400_000;
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);

/** Daily contribution counts keyed by YYYY-MM-DD, from the GitHub calendar. */
export function dailyMap(u: GitHubUser): Map<string, number> {
  const m = new Map<string, number>();
  for (const w of u.contributionsCollection.contributionCalendar.weeks)
    for (const d of w.contributionDays) m.set(d.date, d.contributionCount);
  return m;
}

/** Counts for the `n` days ending on `end` (inclusive), oldest first. Missing days count as 0. */
export function lastDays(m: Map<string, number>, n: number, end: number): number[] {
  const out: number[] = [];
  for (let i = n - 1; i >= 0; i--) out.push(m.get(iso(end - i * DAY)) ?? 0);
  return out;
}

export function streaks(days: number[]): { longest: number; current: number } {
  let longest = 0;
  let run = 0;
  for (const c of days) {
    run = c > 0 ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  // current streak: count back from the end; today being empty doesn't break it yet
  let current = 0;
  let i = days.length - 1;
  if (i >= 0 && days[i] === 0) i--;
  for (; i >= 0 && days[i]! > 0; i--) current++;
  return { longest, current };
}

export function githubStats(u: GitHubUser, prs: PullRequest[], now: number) {
  const m = dailyMap(u);
  // the calendar ends on the last day GitHub reported; anchor on that so time zones don't drop "today"
  const lastDate = [...m.keys()].sort().at(-1);
  const end = lastDate ? Date.parse(`${lastDate}T00:00:00Z`) : now;
  const calendar = lastDays(m, 371, end);
  const weekly: number[] = [];
  for (let w = 0; w < 52; w++) weekly.push(calendar.slice(7 + w * 7, 14 + w * 7).reduce((s, c) => s + c, 0));
  const { longest, current } = streaks(calendar);
  const projects = u.repositories.nodes.filter((r) => isProject(r).ok);
  const own = u.repositories.nodes.filter((r) => !r.isFork);
  const langs = new Map<string, number>();
  for (const r of projects) for (const e of r.languages.edges) langs.set(e.node.name, (langs.get(e.node.name) ?? 0) + e.size);
  return {
    projects: projects.length,
    outsidePRs: prs.filter((p) => p.repository.owner.login.toLowerCase() !== u.login.toLowerCase() && isMeaningfulPR(p) && isAcceptedByOthers(p, u.login)).length,
    stars: own.reduce((s, r) => s + r.stargazerCount, 0),
    contributions: u.contributionsCollection.contributionCalendar.totalContributions,
    activeWeeks: weekly.filter((w) => w > 0).length,
    longestStreak: longest,
    currentStreak: current,
    languages: [...langs.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([n]) => n),
    weekly,
    daily: calendar.slice(-35),
    calendar,
    calendarStart: iso(end - 370 * DAY),
  };
}

/**
 * The repos worth showing on a profile: the ones the owner picked, in their order, else counted projects first, by stars
 * then recent work. Picks only choose what is shown, never what counts. `extra` holds picked repos that are not in
 * the list we fetched. A pick that is gone, private or a fork is left out.
 */
export function topRepos(u: GitHubUser, n = 3, now = Date.now(), pins: string[] = [], extra: Repo[] = []): { repos: ShownRepo[]; pinned: boolean } {
  const shown = (r: Repo): ShownRepo => {
    const { ok: counts, why } = isProject(r);
    return {
      name: r.name,
      counts,
      note: !counts ? `Doesn't count yet: ${why}` : recency(r, now) === 1 ? "Counts toward the score" : recency(r, now) === 0.5 ? "Counts half: last own commit over a year ago" : "Counts a quarter: last own commit over two years ago",
      description: r.description,
      stars: r.stargazerCount,
      lang: r.primaryLanguage?.name ?? null,
      homepage: siteLink(r.homepageUrl),
      commits: r.defaultBranchRef?.target?.history?.totalCount ?? 0,
    };
  };
  const own = u.repositories.nodes.filter((r) => !r.isFork && !r.isPrivate);
  const byName = new Map([...extra.filter((r) => !r.isFork && !r.isPrivate), ...own].map((r) => [r.name.toLowerCase(), r]));
  const picked = pins.flatMap((name) => byName.get(name.toLowerCase()) ?? []);
  if (picked.length) return { repos: picked.map(shown), pinned: true };
  const best = own
    .filter((r) => !r.isArchived && r.name.toLowerCase() !== u.login.toLowerCase()) // not the profile README repo
    .sort(
      (a, b) =>
        Number(isProject(b).ok) - Number(isProject(a).ok) ||
        b.stargazerCount - a.stargazerCount ||
        Date.parse(b.pushedAt ?? "0") - Date.parse(a.pushedAt ?? "0"),
    );
  return { repos: best.slice(0, n).map(shown), pinned: false };
}
type ShownRepo = GitHubBoard["repos"][number];

// Which part to name when several are equally full: the more telling signal first.
const PRIORITY = ["outside", "rating", "impact", "shipping", "projects", "solved", "consistency", "contests", "breadth", "recency", "tenure"];
const num = (d: string) => Number((d.match(/\d[\d,]*/)?.[0] ?? "0").replace(/,/g, ""));
type P = { key: string; points: number; max: number; detail: string };
const PHRASE: Record<string, (d: string, parts: P[]) => string> = {
  outside: (d) => `${count(num(d), "PR")} merged into other repos`,
  projects: (d) => `${count(num(d), "project")} that count`,
  consistency: (d) => (d.startsWith("built") ? `Built in public ${num(d)} of 52 weeks` : `Active ${num(d)} of 52 weeks`),
  impact: (d) => (num(d) ? `${count(num(d), "star")} on own repos` : `${count(num(d.replace("0 stars, ", "")), "fork")} of own repos`),
  breadth: (d) => `Real code in ${count(num(d), "language")}`,
  // shipped projects are a subset of the counted ones; say so, since the board shows the project count beside it
  shipping: (d, parts) => {
    const all = num(parts.find((p) => p.key === "projects")?.detail ?? "");
    return all > num(d) ? `${num(d)} of ${all} projects are live` : `${count(num(d), "project")}, all live`;
  },
  tenure: () => "On GitHub for years",
  solved: (d) => {
    const [e = 0, m = 0, h = 0] = (d.match(/\d+/g) ?? []).map(Number);
    return `${(e + m + h).toLocaleString("en-IN")} solved, ${h} hard`;
  },
  rating: (d) => `Contest rating ${num(d)}`,
  contests: (d) => count(num(d), "contest"),
  recency: () => "Solved something this quarter",
};

/** One short line naming what carries the score: the fullest part, ties broken by how telling it is. */
export function why(parts: { key: string; points: number; max: number; detail: string }[], exclude: string[] = []): string {
  const rank = (k: string) => (PRIORITY.indexOf(k) + 1 || 99);
  const best = [...parts]
    // weeks that count without being public are nothing to stand out for: the line would say "0 of 52"
    .filter((p) => p.points > 0 && p.key !== "tenure" && !exclude.includes(p.key) && !(p.key === "consistency" && num(p.detail) === 0))
    .sort((a, b) => Math.round((b.points / b.max) * 10) - Math.round((a.points / a.max) * 10) || rank(a.key) - rank(b.key))[0];
  if (!best) return "Just getting started";
  return (PHRASE[best.key] ?? ((d: string) => d.charAt(0).toUpperCase() + d.slice(1)))(best.detail, parts);
}
