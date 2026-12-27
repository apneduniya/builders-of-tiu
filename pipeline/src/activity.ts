// Scoring v0.3 commit filter (ADR 0006): which public commits count as building. Pure, so every rule is tested.
// Only metadata is used: dates, line counts, the first line of the message and the committer's login. No code.

import { countsAt, type PushLog } from "./pushes";

export type CommitMeta = {
  oid?: string;
  /** with its own time zone, which is how GitHub picks the day on the contribution graph */
  author?: { date: string | null } | null;
  authoredDate: string;
  committedDate: string;
  additions: number;
  deletions: number;
  message: string;
  committer: { user: { login: string } | null } | null;
};

export type Exclusion = "bot" | "profile" | "tiny" | "repeated" | "early";
export type RepoActivity = {
  /** UTC dates (YYYY-MM-DD) with at least one commit that counts */
  days: string[];
  /** commits left out, by rule */
  excluded: Partial<Record<Exclusion, number>>;
  /** share of sampled commits that count, used for days the sample doesn't reach */
  passRate: number;
  /** days on the contribution graph that commits claim but GitHub didn't get until more than 14 days later, one per commit */
  late?: string[];
  /** commits that count on the day GitHub got them instead of the date written in them */
  moved?: number;
};

// GitHub's own web-editor and upload messages repeat by design; they are not automation.
const WEB_DEFAULT = /^(add files via upload|(update|create|delete|rename) \S+)$/i;
const firstLine = (m: string) => m.split("\n")[0]!.trim().toLowerCase();

/**
 * Classify one repo's sampled commits.
 * - bot: committed by an account ending in [bot] (GitHub Actions, scheduled jobs)
 * - profile: the profile README repo (login/login), which automations update daily
 * - tiny: 2 changed lines or fewer
 * - repeated: the same first line in 20+ commits and over half the sample (a scheduled job), unless it's a GitHub web default
 * - early: committed before the repo existed on GitHub (imported or backdated history; credited via Projects instead)
 * A commit's day is its committer date, which moves when work is rebased, unless GitHub got it more than 14 days later: then
 * it is the day GitHub got it (pushes.ts), because both dates in a commit are whatever its author's computer says.
 */
export function classifyRepo(commits: CommitMeta[], opts: { isProfile: boolean; repoCreatedAt: string; log?: PushLog | null }): RepoActivity {
  const excluded: RepoActivity["excluded"] = {};
  const bump = (k: Exclusion) => {
    excluded[k] = (excluded[k] ?? 0) + 1;
  };
  const msgCount = new Map<string, number>();
  for (const c of commits) msgCount.set(firstLine(c.message), (msgCount.get(firstLine(c.message)) ?? 0) + 1);
  const automated = new Set(
    [...msgCount].filter(([m, n]) => n >= 20 && n / commits.length > 0.5 && !WEB_DEFAULT.test(m)).map(([m]) => m),
  );
  const created = Date.parse(opts.repoCreatedAt) - 86_400_000;
  const days = new Set<string>();
  const late: string[] = [];
  let moved = 0;
  const shas = commits.map((c) => c.oid ?? "");
  let ok = 0;
  for (const [i, c] of commits.entries()) {
    const at = countsAt(c.committedDate, i, shas, opts.log ?? null);
    const authored = c.author?.date ?? c.authoredDate;
    if (countsAt(authored, i, shas, opts.log ?? null) !== authored) late.push(authored.slice(0, 10));
    const why: Exclusion | null = opts.isProfile
      ? "profile"
      : c.committer?.user?.login?.endsWith("[bot]")
        ? "bot"
        : automated.has(firstLine(c.message))
          ? "repeated"
          : Date.parse(c.committedDate) < created
            ? "early"
            : c.additions + c.deletions <= 2
              ? "tiny"
              : null;
    if (why) bump(why);
    else {
      ok++;
      if (at !== c.committedDate) moved++;
      days.add(at.slice(0, 10));
    }
  }
  return { days: [...days].sort(), excluded, passRate: commits.length ? ok / commits.length : 0, ...(late.length ? { late: late.sort() } : {}), ...(moved ? { moved } : {}) };
}

/**
 * Days from GitHub's per-repo contribution list that the 100-commit sample didn't reach count when the
 * repo's sample mostly passes (at least half), so a long-running real project isn't cut off at 100 commits.
 */
export function extraDays(contribDays: string[], sampled: RepoActivity, sampleStart: string | null, isProfile: boolean): string[] {
  if (isProfile || sampled.passRate < 0.5 || !sampleStart) return [];
  return contribDays.filter((d) => d < sampleStart);
}

/** Days with something on the contribution graph besides commits that came in long after the date they carry: GitHub draws
 *  those on the date written in them. */
export function provenDays(calendar: { date: string; contributionCount: number }[], repos: RepoActivity[] = []): string[] {
  const late = new Map<string, number>();
  for (const d of repos.flatMap((r) => r.late ?? [])) late.set(d, (late.get(d) ?? 0) + 1);
  return calendar.filter((d) => d.contributionCount > (late.get(d.date) ?? 0)).map((d) => d.date);
}

/** Week index (0..51) of a date within a 52-week window that starts on `windowStart` (YYYY-MM-DD). */
export function weekIndex(date: string, windowStart: string): number | null {
  const i = Math.floor((Date.parse(date) - Date.parse(windowStart)) / (7 * 86_400_000));
  return i >= 0 && i < 52 ? i : null;
}

/**
 * Consistency (cap 16): a week with public building counts fully; a week with only private (or uncountable)
 * activity counts 25%. Volume doesn't matter.
 */
export function buildWeeks(publicDays: string[], activeWeekIdx: Set<number>, windowStart: string, verifiedPrivateDays: string[] = []) {
  const pub = new Set(publicDays.map((d) => weekIndex(d, windowStart)).filter((i): i is number => i !== null));
  // weeks of private commits the owner let us verify (claimed profiles, Tier 2: ADR 0008) count 75%
  const verified = new Set(verifiedPrivateDays.map((d) => weekIndex(d, windowStart)).filter((i): i is number => i !== null && !pub.has(i)));
  const all = new Set([...activeWeekIdx, ...pub, ...verified]);
  const privateOnly = all.size - pub.size - verified.size;
  return {
    publicWeeks: pub.size,
    verifiedPrivateWeeks: verified.size,
    privateOnlyWeeks: privateOnly,
    points: Math.min(16, ((pub.size + 0.75 * verified.size + 0.25 * privateOnly) / 52) * 16),
  };
}

export type Stargazer = { starredAt: string; createdAt: string; repos: number };
/** Stars from accounts under 90 days old at starring time with no repos of their own don't count (StarScout-lite). */
export function validStarRate(sample: Stargazer[]): number {
  if (!sample.length) return 1;
  const bad = sample.filter((s) => Date.parse(s.starredAt) - Date.parse(s.createdAt) < 90 * 86_400_000 && s.repos === 0).length;
  return (sample.length - bad) / sample.length;
}
