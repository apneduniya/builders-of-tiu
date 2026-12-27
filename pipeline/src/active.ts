// Who holds a rank (docs/SCORING.md, "Boards and ranks"): people building now. Everyone else keeps their profile and
// score and is "resting": rank null, off the default board, back on it once they are building again.
import { provenDays } from "./activity";
import type { PersonRaw } from "./fetch";
import type { LeetCodeData } from "./sources/leetcode";

const DAY = 86_400_000;
/** Long enough that a month of exams takes nobody off the board. */
export const ACTIVE_WEEKS = 12;
/** Building again and again, not one quick commit (Adarsh, 23 Dec 2026). */
export const BUILDING_WEEKS = 3;
export const ACTIVE_DAYS_LEETCODE = 90;

/** GitHub's own weeks, the columns of the contribution graph: Sunday to Saturday. */
const weekOf = (date: string) => Math.floor((Date.parse(date) / DAY + 4) / 7);

/** Contributions in at least 3 different weeks of the last 12: any GitHub shows on the profile (private ones too, if the
 *  person shows them), and weeks of private work they let us verify (ADR 0008). */
export function githubActive(gh: NonNullable<PersonRaw["github"]>, now = Date.now()): boolean {
  const from = new Date(now - ACTIVE_WEEKS * 7 * DAY).toISOString().slice(0, 10);
  const days = gh.user.contributionsCollection.contributionCalendar.weeks.flatMap((w) => w.contributionDays);
  const built = [...provenDays(days, gh.activity?.repos), ...(gh.activity?.verifiedPrivateWeeks ?? [])];
  return new Set(built.filter((d) => d > from).map(weekOf)).size >= BUILDING_WEEKS;
}

/** An accepted solution in the last 90 days: the same rule as the score's Recency part. */
export const leetcodeActive = (d: LeetCodeData, now = Date.now()): boolean =>
  d.recentAcTimestamps.some((t) => now - t * 1000 < ACTIVE_DAYS_LEETCODE * DAY);
