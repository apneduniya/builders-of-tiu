// Looks after short fetches. After a push only the repos that moved are read again and the rest is kept (fetch.ts), so a mistake
// in that would show an old value and nobody would notice. Two checks find it, without anyone reading a log:
//
//   side by side   some short fetches get a full one right after them: all of the first ones, then 1 in 10 for a day, then
//                  1 in 50, and from the start again when the code that fetches changes
//   hours later    when it is someone's turn for a full fetch, what the short one before it kept is held against it, for free
//
// The full answer is always the one that gets used. Whoever a short fetch was wrong for is fetched in full for a week. When that
// happens to TOO_MANY people in a week, or GitHub can't be asked for checks, everyone is, and then it starts over with every
// short fetch checked. It is all kept in a file, so a restart forgets nothing, and nothing goes on and off within hours.
import { join } from "node:path";
import { z } from "zod";
import { paths, readJson, writeJson } from "./lib/paths";
import { DAYS, type LastFetch, type Repo } from "./sources/github";

const DAY = 86_400_000;
const WEEK = 7 * DAY;
export const FIRST = 10;
export const EVERY = { firstDay: 10, later: 50 };
export const TOO_MANY = 3;
/** People in a row whose check failed: what can't be checked isn't trusted. */
export const FAILED = 5;

const State = z.object({
  /** the code that fetches, since when it is this one, and how many short fetches it made */
  code: z.string(),
  since: z.string().datetime(),
  fetches: z.number(),
  /** whose check failed since the last one that worked */
  failed: z.array(z.string()),
  /** who a short fetch was wrong for, and when, until one is right again */
  wrong: z.record(z.string().datetime()),
  /** everyone is fetched in full */
  off: z.object({ until: z.string().datetime(), why: z.string() }).optional(),
});
type State = z.infer<typeof State>;

const FILE = join(paths.cache, "short-fetch.json");
const CODE = ["fetch.ts", "short.ts", "activity.ts", "pushes.ts", "sources/github.ts"];

export class ShortFetches {
  /** GitHub's own lists can be some seconds behind: that long after a difference it is looked at once more. */
  lag = 20_000;
  /** Then a check is given up. The watcher gives a few people two minutes together (watch.ts). */
  patience = 60_000;
  private right = 0;
  private mistakes: string[][] = [];
  private failures: string[] = [];
  private turnedOff = false;

  constructor(readonly s: State, private now: () => number = Date.now, private file = FILE) {}

  static async load(now: () => number = Date.now, file = FILE): Promise<ShortFetches> {
    const code = Bun.hash((await Promise.all(CODE.map((f) => Bun.file(join(import.meta.dir, f)).text()))).join("")).toString(36);
    const start: State = { code, since: new Date(now()).toISOString(), fetches: 0, failed: [], wrong: {} };
    const was = State.safeParse(await readJson<unknown>(file, null).catch(() => null));
    if (!was.success) return new ShortFetches(start, now, file); // missing or odd: everything is checked, as on the first day
    const { off, wrong } = was.data;
    const over = !!off && now() >= Date.parse(off.until);
    return new ShortFetches(over ? { ...start, wrong } : was.data.code !== code ? { ...start, wrong, off } : was.data, now, file);
  }
  save = () => writeJson(this.file, this.s);
  private lately = (at: string | undefined) => !!at && this.now() - Date.parse(at) < WEEK;

  /** Whether only what moved may be asked for. */
  allowed(key: string): boolean {
    return !this.s.off && !this.lately(this.s.wrong[key]);
  }
  /** For every short fetch: whether this one is checked. So is the first one after a mistake, and the next after a check that failed. */
  due(key: string): boolean {
    const n = this.s.fetches++;
    const every = this.now() - Date.parse(this.s.since) < DAY ? EVERY.firstDay : EVERY.later;
    return n < FIRST || n % every === 0 || key in this.s.wrong || this.s.failed.length > 0;
  }

  /** What a check found: the fields that were wrong, none when all was right. */
  found(key: string, wrong: string[], sideBySide: boolean) {
    if (sideBySide) this.s.failed = [];
    if (!wrong.length) {
      this.right++;
      delete this.s.wrong[key];
      return;
    }
    this.mistakes.push(wrong);
    this.s.wrong[key] = new Date(this.now()).toISOString();
    const people = Object.values(this.s.wrong).filter(this.lately).length;
    if (people >= TOO_MANY) this.turnOff(WEEK, `wrong for ${people} people within a week`);
  }
  /** A check that couldn't be made says nothing about the fetch. */
  failed(key: string, why: string) {
    this.failures.push(why);
    this.s.failed = [...new Set([...this.s.failed, key])];
    if (this.s.failed.length >= FAILED) this.turnOff(DAY, `no check worked for ${this.s.failed.length} people in a row`);
  }
  private turnOff(ms: number, why: string) {
    if (this.s.off) return;
    this.s.off = { until: new Date(this.now() + ms).toISOString(), why };
    this.turnedOff = true;
  }

  /** For the watcher's log: numbers and fields, never whose. */
  lines(): string[] {
    const { right, mistakes, failures } = this;
    return [
      ...(mistakes.length ? [`check: SHORT FETCH WRONG for ${mistakes.length} of ${mistakes.length + right} (${[...new Set(mistakes.flat())].join(", ")}). The full answer is used, and they are fetched in full for a week`] : []),
      ...(right && !mistakes.length ? [`check: ${right} right`] : []),
      ...(failures.length ? [`check: ${failures.length} failed (${failures[0]}), the next short fetch is checked instead`] : []),
      ...(this.turnedOff ? [`check: ${this.off()}`] : []),
    ];
  }
  off(): string | null {
    return this.s.off ? `SHORT FETCHES ARE OFF until ${this.s.off.until.slice(0, 16)}Z, ${this.s.off.why}. Everyone is fetched in full (docs/OPERATIONS.md)` : null;
  }
}

/**
 * What a short fetch got wrong, by field: the full one right after it says something else, and a second short one, asked after
 * both, still says what the first did. Otherwise it was GitHub that changed in between. Left out is what both ask for in the
 * same words (profile, PRs, whose days), what GitHub had no answer for, and what is known to change without a push: the
 * commits of a repo that has another default branch now, and the share of stars that count.
 */
export function missed(short: LastFetch, full: LastFetch, again: LastFetch = short): string[] {
  const wrong = new Set<string>();
  const stale = (x: unknown, y: unknown, z: unknown) => !Bun.deepEquals(x, y) && Bun.deepEquals(x, z);

  const repos = (g: LastFetch) => new Map(g.user.repositories.nodes.map((r) => [r.name, r]));
  const [a, b, c] = [repos(short), repos(full), repos(again)];
  const counted = (r: Repo) => !!r.defaultBranchRef?.target?.history?.nodes;
  for (const name of new Set([...a.keys(), ...b.keys()])) {
    const [x, y, z] = [a.get(name), b.get(name), c.get(name)];
    if (!x || !y) {
      if (!x === !z) wrong.add("repos");
      continue;
    }
    for (const k of Object.keys(y) as (keyof Repo)[]) {
      if (k === "defaultBranchRef" && (!counted(x) || !counted(y) || x[k]!.name !== y[k]!.name)) continue;
      if (stale(x[k], y[k], z?.[k])) wrong.add(k === "defaultBranchRef" ? "commits" : k);
    }
  }

  const days = (g: LastFetch) => new Map(g.activity.repos.filter((r) => r.seen).map((r) => [r.repo, DAYS.map((k) => r[k])]));
  const [d, e, f] = [days(short), days(full), days(again)];
  for (const [repo, x] of d) if (e.has(repo) && stale(x, e.get(repo), f.get(repo))) wrong.add("days");
  return [...wrong];
}
