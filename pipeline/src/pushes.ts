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

/** Where a list that only goes up first reaches `least`; its length when it never does. */
function reaches(list: number[], least: number): number {
  let [from, to] = [0, list.length];
  while (from < to) {
    const mid = (from + to) >> 1;
    if (list[mid]! >= least) to = mid;
    else from = mid + 1;
  }
  return from;
}

/**
 * When a commit counts: on the date written in it if GitHub got it within 14 days of that, else on the day GitHub got it.
 * `shas` are the person's commits on the default branch, newest first; `i` is this one's place in them, if it is there.
 * A log can hold 2,000 pushes and is asked about twice a commit, so it is read once here and only searched after that.
 */
export function countsFrom(shas: string[], log: PushLog | null): (written: string, i: number | null) => string {
  if (!log?.pushes.length) return (written) => written;
  const upwards = [...log.pushes].reverse(); // oldest first
  const times = upwards.map((p) => Date.parse(p.at));
  const own = times.filter((t, n) => upwards[n]!.by === "own" && !Number.isNaN(t)).sort((a, b) => a - b);
  // The latest time so far, push by push: it only goes up, whatever order the log is in, and where it first reaches a time
  // is the first push at or after that time.
  const latest = (some: (p: Push) => boolean) => {
    let max = Number.NEGATIVE_INFINITY;
    return times.map((t, n) => (max = some(upwards[n]!) && t > max ? t : max));
  };
  const [all, people] = [latest(() => true), latest((p) => p.by !== "bot")];
  // the same for how near the top of the branch a push left it, turned round so that it goes up too
  const place = new Map(shas.map((s, n) => [s, n]));
  let top = Number.NEGATIVE_INFINITY;
  const tops = upwards.map((p) => (top = Math.max(top, -(place.get(p.after) ?? Number.POSITIVE_INFINITY))));

  return (written, i) => {
    const t = Date.parse(written);
    const [from, to] = [t - SLACK, t + LATE_DAYS * DAY];
    // They did push then. If the commit came in later all the same, its branch was rewritten or merged, not its date.
    if (own[reaches(own, from)]! <= to) return written;
    // the first push that left this commit, or one built on it, at the top of a branch: by then it was there
    let came = i === null ? upwards.length : reaches(tops, -i);
    if (came === upwards.length) came = reaches(people, from);
    if (came === upwards.length) came = reaches(all, from);
    if (came === upwards.length) came--;
    if (times[came]! >= from && times[came]! <= to) return written;
    // it may have been there before the log begins
    if (came === 0 && !log.whole) return written;
    return upwards[came]!.at;
  };
}
