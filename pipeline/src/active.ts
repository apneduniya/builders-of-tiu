// Who holds a rank (docs/SCORING.md, "Boards and ranks"): people building now. Everyone else keeps their profile and
// score and is "resting": rank null, off the default board, back on it the day after they do something new.
import type { PersonRaw } from "./fetch";
import type { LeetCodeData } from "./sources/leetcode";

const DAY = 86_400_000;
/** Long enough that a month of exams takes nobody off the board. */
export const ACTIVE_WEEKS = 12;
export const ACTIVE_DAYS_LEETCODE = 90;

/** Any contribution GitHub shows on the profile in the last 12 weeks (private ones too, if the person shows them),
 *  or a week of private work they let us verify (ADR 0008). */
export function githubActive(gh: NonNullable<PersonRaw["github"]>, now = Date.now()): boolean {
  const from = new Date(now - ACTIVE_WEEKS * 7 * DAY).toISOString().slice(0, 10);
  const days = gh.user.contributionsCollection.contributionCalendar.weeks.flatMap((w) => w.contributionDays);
  return days.some((d) => d.contributionCount > 0 && d.date > from) || !!gh.activity?.verifiedPrivateWeeks?.some((d) => d > from);
}

/** An accepted solution in the last 90 days: the same rule as the score's Recency part. */
export const leetcodeActive = (d: LeetCodeData, now = Date.now()): boolean =>
  d.recentAcTimestamps.some((t) => now - t * 1000 < ACTIVE_DAYS_LEETCODE * DAY);
