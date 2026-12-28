// How the watcher looks at GitHub (watch.ts): in small looks, or, when that isn't going well, at everyone at once every 2 minutes.

const MINUTE = 60_000;
/** One question about 50 people takes 3 to 7 s. Past this, or without an answer, it went badly. */
export const SLOW = 10_000;
/** This many of the last `LAST` questions going badly is GitHub having trouble. One refusal is enough by itself. */
const BAD = 4;
const LAST = 10;
/** How long small looks then stay off after the last trouble. Twice as long when it starts again soon after. */
export const REST = { first: 15 * MINUTE, most: 4 * 60 * MINUTE };

export type Asked = { ms: number; ok: boolean; refused: boolean };

export class Pace {
  private bad: boolean[] = [];
  private until = 0;
  private rest = REST.first;

  /** `off`: SMALL_LOOKS=off (docs/OPERATIONS.md) */
  constructor(private now: () => number = Date.now, readonly off = process.env.SMALL_LOOKS === "off") {}

  get small() {
    return !this.off && this.now() >= this.until;
  }

  /** How a question went, in either kind of look. */
  note(q: Asked) {
    this.bad = [...this.bad, q.refused || !q.ok || q.ms > SLOW].slice(-LAST);
    if (!q.refused && this.bad.filter(Boolean).length < BAD) return;
    if (this.small) this.rest = this.now() - this.until < this.rest ? Math.min(this.rest * 2, REST.most) : REST.first;
    this.until = this.now() + this.rest;
    this.bad = [];
  }
}
