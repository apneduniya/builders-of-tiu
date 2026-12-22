import type { Tip } from "./advice";

// What one more of a thing is worth at least, from pipeline/src/score.ts: a counted project 4 points, a merged
// pull request 2 (more in popular repos), a live link 2, a language 1.5, a public week 16/52. `most` is as many
// as it is fair to call a next step.
const WEEK = 16 / 52;
const UNIT: Record<
  string,
  { points: number; one: string; many: string; most: number }
> = {
  projects: { points: 4, one: "project", many: "projects", most: 3 },
  outside: { points: 2, one: "merged PR", many: "merged PRs", most: 5 },
  shipping: { points: 2, one: "live link", many: "live links", most: 3 },
  breadth: { points: 1.5, one: "language", many: "languages", most: 2 },
  consistency: {
    points: WEEK,
    one: "public week",
    many: "public weeks",
    most: 12,
  },
};
const STARS_MOST = 25;

const BQ_ANCHORS = [
  [0, 0],
  [10, 4],
  [25, 6],
  [50, 8],
  [75, 9],
  [100, 10],
];
/** Points out of 100 on the 10-point curve; the same anchors as `bq` in pipeline/src/score.ts. */
export function bqOf(points: number) {
  const p = Math.min(100, Math.max(0, points));
  const i = Math.max(
    1,
    BQ_ANCHORS.findIndex(([x]) => p <= x),
  );
  const [x0, y0] = BQ_ANCHORS[i - 1];
  const [x1, y1] = BQ_ANCHORS[i];
  return Math.round((y0 + ((p - x0) / (x1 - x0)) * (y1 - y0)) * 10) / 10;
}

export type Payoff = { rank: number; bq: number; what: string };

/** What `n` more of the next step comes to, at the least: the new score, and the amount in words. */
function plan(score: number, tip: Tip) {
  const { key, points } = tip.part;
  const unit = UNIT[key];
  const privateWeeks =
    key === "consistency" && /only private/.test(tip.part.detail);
  const stars = 10 ** (points / 6) - 1; // Impact is 6 × log10(1 + stars and forks)
  return {
    most: unit?.most ?? (key === "impact" ? STARS_MOST : 0),
    after: (n: number) => {
      const add = unit
        ? n * unit.points * (privateWeeks ? 0.75 : 1) // those weeks already count a quarter
        : 6 * Math.log10(1 + stars + n) - points;
      return score + Math.min(add, tip.gain);
    },
    what: (n: number) =>
      unit
        ? `${n} more ${n === 1 ? unit.one : unit.many}`
        : `${n} more ${n === 1 ? "star" : "stars"}`,
  };
}

/**
 * The smallest amount of the next step that moves this person up, and the rank it earns if nobody else moves.
 * Ties count against them, so it never promises too much. Null when no fair amount does (always at #1).
 */
export function payoff(
  me: { score: number; rank: number },
  tip: Tip,
  /** everyone else's score on the board */
  others: number[],
): Payoff | null {
  const { most, after, what } = plan(me.score, tip);
  for (let n = 1; n <= most; n++) {
    const score = after(n);
    const rank = 1 + others.filter((s) => s >= score).length;
    if (rank < me.rank) return { rank, bq: bqOf(score), what: what(n) };
  }
  return null;
}

/** For someone no fair amount moves up: the smallest amount that gets the most BQ a fair amount can. */
export function bqGain(
  me: { score: number; bq: number },
  tip: Tip,
): Omit<Payoff, "rank"> | null {
  const { most, after, what } = plan(me.score, tip);
  const bq = bqOf(after(most));
  if (!most || bq <= me.bq) return null;
  let n = 1;
  while (bqOf(after(n)) < bq) n++;
  return { bq, what: what(n) };
}
