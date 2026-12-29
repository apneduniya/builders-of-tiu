// Who the watcher fetches next, and who waits (watch.ts).

export type Why = "claims" | "GitHub" | "LeetCode" | "a new student" | "longest ago";
/** `mark` is what the look saw, remembered once they have been fetched. */
export type Task = { why: Why; mark?: { id: string; mark: string } };
/** Whoever is waiting for it goes first. */
export const FIRST: Why[] = ["claims", "GitHub", "LeetCode", "a new student", "longest ago"];

/** Whoever a look saw change is asked only about what changed. Everyone else in full: new people, and those asked about longest
 *  ago, which is how the site learns what a push doesn't show (fetch.ts). SHORT_FETCH=off: everyone in full (docs/OPERATIONS.md). */
export const onlyMoved = (some: [string, Task][], short = process.env.SHORT_FETCH !== "off"): string[] =>
  short ? some.filter(([, t]) => t.why === "GitHub" || t.why === "LeetCode").map(([k]) => k) : [];

const MINUTE = 60_000;
/** How long someone is left alone after GitHub had no answer about them. One huge account must not hold up everyone else. */
export const REST = { tooSlow: 6 * 60 * MINUTE, noAnswer: 60 * MINUTE, claims: 5 * MINUTE };

export class Line {
  private tasks = new Map<string, Task>();
  private until = new Map<string, number>();
  /** rounds left in which people go one by one: a group took too long, and this finds out who it was */
  private single = 0;

  constructor(private now: () => number = Date.now) {}

  add(key: string, t: Task) {
    const has = this.tasks.get(key);
    // someone who asks for something now isn't kept waiting for what went wrong before
    if (t.why === "claims" && has?.why !== "claims") this.until.delete(key);
    if (!has || FIRST.indexOf(t.why) <= FIRST.indexOf(has.why)) this.tasks.set(key, { ...has, ...t });
  }
  resting = (key: string) => (this.until.get(key) ?? 0) > this.now();

  private ready = () => [...this.tasks].filter(([k]) => !this.resting(k)).sort((a, b) => FIRST.indexOf(a[1].why) - FIRST.indexOf(b[1].why));
  get size() {
    return this.ready().length;
  }
  /** The next few: people who asked for something on their own, never together with the rest. */
  next(n: number): [string, Task][] {
    const ready = this.ready();
    const asked = ready.filter(([, t]) => t.why === "claims");
    return (asked.length ? asked : ready).slice(0, this.single ? 1 : n);
  }

  /** Fetched. `slow`: it worked, but took so long that once in a few hours is enough. */
  done(key: string, slow = false) {
    this.tasks.delete(key);
    this.until.delete(key);
    if (this.single) this.single--;
    if (slow) this.until.set(key, this.now() + REST.tooSlow);
  }
  /** GitHub didn't answer about them: they stay in line, for later. */
  noAnswer(key: string) {
    this.rest(key, this.tasks.get(key)?.why === "claims" ? REST.claims : REST.noAnswer);
  }
  /** These took too long together. On their own next, and the one that is too slow alone is left for hours. */
  tooSlow(keys: string[]) {
    if (keys.length > 1) this.single = keys.length;
    else for (const k of keys) this.rest(k, this.tasks.get(k)?.why === "claims" ? REST.claims : REST.tooSlow);
  }
  private rest(key: string, ms: number) {
    this.until.set(key, this.now() + ms);
    if (this.single) this.single--;
  }
}

/** What the look saw of those GitHub was asked about since. Someone who pushed and then changed a setting only got the setting
 *  (fetch.ts): their push isn't ticked off, so the next look finds it again. The maps are key -> when they were last fetched. */
export const seen = (batch: [string, Task][], before: Map<string, string | null>, after: Map<string, string | null>) =>
  batch.flatMap(([k, t]) => (t.mark && after.get(k) && after.get(k) !== before.get(k) ? [t.mark] : []));
