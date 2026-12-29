// How the watcher looks at GitHub (watch.ts): in small looks, a question every few seconds, or, when that isn't going well, at
// everyone at once every 2 minutes.

const MINUTE = 60_000;
/** One question about 50 people takes 3 to 7 s. Past this, or without an answer, it went badly. */
export const SLOW = 10_000;
/** This many of the last `LAST` questions going badly is GitHub having trouble. One refusal is enough by itself. */
const BAD = 4;
const LAST = 10;
/** How long small looks then stay off after the last trouble. Twice as long when it starts again soon after. */
export const REST = { first: 15 * MINUTE, most: 4 * 60 * MINUTE };

export type Asked = { ms: number; ok: boolean; refused: boolean };

/** What went wrong with these questions, for the log. Empty when nothing did. */
export function trouble(asked: Asked[]): string {
  const [refused, lost, slow] = [asked.filter((q) => q.refused), asked.filter((q) => !q.refused && !q.ok), asked.filter((q) => !q.refused && q.ok && q.ms > SLOW)];
  const what = [[refused, "refused"], [lost, "without an answer"], [slow, "slow"]] as const;
  const said = what.flatMap(([q, how]) => (q.length ? `${q.length} ${how}` : [])).join(", ");
  return said && `${said}, of ${asked.length} questions to GitHub`;
}

export class Pace {
  private last: Asked[] = [];
  private until = 0;
  private rest = REST.first;
  /** why small looks went off last */
  why = "";

  /** `off`: SMALL_LOOKS=off (docs/OPERATIONS.md) */
  constructor(private now: () => number = Date.now, readonly off = process.env.SMALL_LOOKS === "off") {}

  /** ms until small looks come back */
  get left() {
    return Math.max(0, this.until - this.now());
  }
  get small() {
    return !this.off && this.now() >= this.until;
  }

  /**
   * How a question of a small look went. Not those of a look at everyone: that one is a burst, which GitHub refuses more easily,
   * and if its trouble counted, small looks would never come back.
   */
  note(q: Asked) {
    this.last = [...this.last, q].slice(-LAST);
    if (!q.refused && this.last.filter((x) => !x.ok || x.ms > SLOW).length < BAD) return;
    this.rest = this.now() - this.until < this.rest ? Math.min(this.rest * 2, REST.most) : REST.first;
    this.until = this.now() + this.rest;
    this.why = trouble(this.last);
    this.last = [];
  }
}
