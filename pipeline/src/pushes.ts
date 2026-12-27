// When GitHub really got a commit (docs/SCORING.md, filter 11). The dates in a commit come from the computer that made it and
// anyone can write any date there; the time of a push is written down by GitHub. Pure, so every rule is tested.

export type Push = {
  /** GitHub's own clock */
  at: string;
  /** own: by the person themself, or a pull request being merged, which is work of that time whatever the branch looks like
   *  today. bot: a scheduled job, which says nothing about when the person worked. */
  by: "own" | "other" | "bot";
  before: string;
  after: string;
};
/** What GitHub wrote down about one repo, newest first. `whole` when it reaches back to the first push. */
export type PushLog = { pushes: Push[]; whole: boolean };

const DAY = 86_400_000;
/** Working offline for a while is normal: up to here the written date stands. */
export const LATE_DAYS = 14;
/** Clocks are off and time zones differ. */
const SLACK = DAY;

/**
 * When a commit counts: on the date written in it if GitHub got it within 14 days of that, else on the day GitHub got it.
 * `shas` are the person's commits on the default branch, newest first; `i` is this one's place in them, if it is there.
 */
export function countsAt(written: string, i: number | null, shas: string[], log: PushLog | null): string {
  if (!log?.pushes.length) return written;
  const t = Date.parse(written);
  const soon = (p: Push) => Date.parse(p.at) >= t - SLACK && Date.parse(p.at) <= t + LATE_DAYS * DAY;
  // They did push then. If the commit came in later all the same, its branch was rewritten or merged, not its date.
  if (log.pushes.some((p) => p.by === "own" && soon(p))) return written;

  const upwards = [...log.pushes].reverse(); // oldest first
  const oldest = upwards[0]!;
  // the first push that left this commit, or one built on it, at the top of a branch: by then it was there
  const place = new Map(shas.map((s, n) => [s, n]));
  const known = i === null ? undefined : upwards.find((p) => (place.get(p.after) ?? Number.POSITIVE_INFINITY) <= i);
  const next = (some: Push[]) => some.find((p) => Date.parse(p.at) >= t - SLACK);
  const came = known ?? next(upwards.filter((p) => p.by !== "bot")) ?? next(upwards) ?? log.pushes[0]!;
  if (soon(came)) return written;
  // it may have been there before the log begins
  if (came === oldest && !log.whole) return written;
  return came.at;
}
