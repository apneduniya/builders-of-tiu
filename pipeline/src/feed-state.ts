// Activity feed, phase 2 (docs/specs/recent-activity.md): events that only show as a change between two days.
// Each run saves a small private state file (data/history/state/YYYY-MM-DD.json): per listed person, their level on
// each board, LeetCode solved / hard / rating, and stars per public repo. The feed compares consecutive days and
// emits an event the FIRST time someone reaches a level, a solved count, a rating or a star count. Like the rest of
// the feed it is recomputed from these files on every run, so nothing is appended. Whoever is on the
// suppress list is taken out of every file (scrubStates).
import { mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
import type { PersonRaw } from "./fetch";
import { LEVELS, type Level, type Snapshot } from "./schema";

export type PersonState = {
  /** level on the GitHub and LeetCode boards */
  gl?: Level;
  ll?: Level;
  solved?: number;
  hard?: number;
  rating?: number | null;
  /** "login/repo" -> stars that count (the stargazer sample's share applied, as in scoring) */
  stars?: Record<string, number>;
};
export type DayState = { at: string; scoring: string; people: Record<string, PersonState> };
export type StateDay = { date: string; state: DayState };

export const SOLVED_STEPS = [50, 100, 250, 500, 1000];
export const RATING_STEPS = [1500, 1800, 2000, 2200];
export const STAR_STEPS = [10, 25, 50, 100, 250, 500];
/** Stars are only tracked from here, so the files stay small. */
const STAR_FLOOR = 5;

export function stateDir(root: string) {
  const dir = join(root, "history", "state");
  mkdirSync(dir, { recursive: true });
  return dir;
}

export async function readStates(dir: string): Promise<StateDay[]> {
  const files = readdirSync(dir).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
  const out: StateDay[] = [];
  for (const f of files) out.push({ date: f.slice(0, 10), state: (await Bun.file(join(dir, f)).json()) as DayState });
  return out;
}

export async function writeState(dir: string, date: string, state: DayState) {
  await Bun.write(join(dir, `${date}.json`), JSON.stringify(state));
}

/** Takes these people out of every past day, as `scrub` does for ranks (history.ts). */
export async function scrubStates(dir: string, days: StateDay[], ids: Set<string>) {
  for (const { date, state } of days) {
    const hit = Object.keys(state.people).filter((id) => ids.has(id));
    if (!hit.length) continue;
    for (const id of hit) delete state.people[id];
    await writeState(dir, date, state);
  }
}

/** Today's state from the snapshot (levels, LeetCode) and the raw data (stars on public repos). */
export function captureState(snap: Snapshot, people: PersonRaw[]): DayState {
  const byNode = new Map(people.filter((p) => p.github).map((p) => [p.github!.user.id, p]));
  const out: DayState = { at: snap.generatedAt, scoring: snap.scoringVersion, people: {} };
  for (const p of snap.people) {
    const s: PersonState = {};
    if (p.gh) s.gl = p.gh.level;
    if (p.lc) Object.assign(s, { ll: p.lc.level, solved: p.lc.solved.total, hard: p.lc.solved.hard, rating: p.lc.rating });
    const raw = p.ghId ? byNode.get(p.ghId)?.github : undefined;
    if (raw) {
      const rate = raw.activity?.starRate ?? {};
      for (const r of raw.user.repositories.nodes) {
        if (r.isFork || r.isPrivate !== false) continue;
        const n = Math.round(r.stargazerCount * (rate[r.name] ?? 1));
        if (n >= STAR_FLOOR) (s.stars ??= {})[`${raw.user.login}/${r.name}`] = n;
      }
    }
    out.people[p.id] = s;
  }
  return out;
}

export type Change =
  | { kind: "level"; person: string; at: string; board: "github" | "leetcode"; level: Level }
  | { kind: "leetcode"; person: string; at: string; metric: "solved" | "hard" | "rating"; value: number }
  | { kind: "stars"; person: string; at: string; repo: string; value: number };

const rankOf = (l: Level | undefined) => (l ? LEVELS.indexOf(l) : -1); // LEVELS runs newcomer → top
/** The highest step in `steps` that `now` reaches and `before` didn't. */
const crossed = (steps: number[], before: number, now: number) => steps.filter((t) => before < t && now >= t).at(-1);

/**
 * Firsts between consecutive days, for days on or after `since` (YYYY-MM-DD). A change counts only when the person
 * was on both days and has never been at that mark on any earlier day. Level ups are skipped on a day the scoring
 * version changed, or when more than `systemic` of the people level up at once: that's a rule change, not work.
 */
export function changes(days: StateDay[], since: string, systemic = 0.1): Change[] {
  const out: Change[] = [];
  // the best each person has reached on any day so far
  const best = new Map<string, { gl: number; ll: number; solved: number; hard: number; rating: number; stars: Record<string, number> }>();
  const seen = (id: string) => {
    let b = best.get(id);
    if (!b) best.set(id, (b = { gl: -1, ll: -1, solved: 0, hard: 0, rating: 0, stars: {} }));
    return b;
  };
  for (let i = 0; i < days.length; i++) {
    const { date, state } = days[i]!;
    const prev = days[i - 1]?.state;
    const today: Change[] = [];
    const levels: Change[] = [];
    if (prev && date >= since) {
      for (const [id, s] of Object.entries(state.people)) {
        const p = prev.people[id];
        if (!p) continue; // new on the board: being listed isn't an event
        const b = seen(id);
        for (const [key, board] of [["gl", "github"], ["ll", "leetcode"]] as const) {
          const now = rankOf(s[key]);
          if (p[key] && now > rankOf(p[key]) && now > b[key]) levels.push({ kind: "level", person: id, at: state.at, board, level: s[key]! });
        }
        if (s.solved != null && p.solved != null) {
          const t = crossed(SOLVED_STEPS, Math.max(p.solved, b.solved), s.solved);
          if (t) today.push({ kind: "leetcode", person: id, at: state.at, metric: "solved", value: t });
        }
        if (s.hard && p.hard === 0 && b.hard === 0) today.push({ kind: "leetcode", person: id, at: state.at, metric: "hard", value: 1 });
        // no LeetCode the day before: they linked it today, whenever they got that rating
        if (s.rating != null && p.solved != null) {
          const t = crossed(RATING_STEPS, Math.max(p.rating ?? 0, b.rating), s.rating);
          if (t) today.push({ kind: "leetcode", person: id, at: state.at, metric: "rating", value: t });
        }
        for (const [repo, n] of Object.entries(s.stars ?? {})) {
          const was = p.stars?.[repo];
          if (was == null) continue; // not tracked yesterday: can't tell when it got there
          const t = crossed(STAR_STEPS, Math.max(was, b.stars[repo] ?? 0), n);
          if (t) today.push({ kind: "stars", person: id, at: state.at, repo, value: t });
        }
      }
      const people = Object.keys(state.people).length;
      if (state.scoring === prev.scoring && levels.length <= Math.max(5, people * systemic)) out.push(...levels);
      out.push(...today);
    }
    // remember today's marks as reached
    for (const [id, s] of Object.entries(state.people)) {
      const b = seen(id);
      b.gl = Math.max(b.gl, rankOf(s.gl));
      b.ll = Math.max(b.ll, rankOf(s.ll));
      b.solved = Math.max(b.solved, s.solved ?? 0);
      b.hard = Math.max(b.hard, s.hard ?? 0);
      b.rating = Math.max(b.rating, s.rating ?? 0);
      for (const [repo, n] of Object.entries(s.stars ?? {})) b.stars[repo] = Math.max(b.stars[repo] ?? 0, n);
    }
  }
  return out;
}
