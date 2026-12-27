import { displayName } from "@/lib/format";
import type { Person } from "@/lib/types";

// "Rank over time": the few places around one person, day by day, and who held them (pure, tested).

const DAY = 86_400_000;
const SPAN = 30;
/** Past this many places a row each would be too thin to follow, and the people in them too many to name. */
const CLOSE = 6;
const ROWS = 5;

export type Runner = {
  id: string;
  name: string;
  avatar: boolean;
  /** rank on each of the days; null where they weren't ranked or nothing was saved */
  ranks: (number | null)[];
};
export type Race = {
  /** how many days before the last one each reading was taken: 9, 8, 6 ... 0 */
  ago: number[];
  /** "26 Dec" for each of them */
  labels: string[];
  /** the places drawn, best first */
  from: number;
  to: number;
  /** every place has a row of its own */
  close: boolean;
  me: Omit<Runner, "ranks"> & { ranks: number[] };
  /** whoever holds the other places today; nobody when the climb is too long to give each place a row */
  others: Runner[];
};

// One for every label: making it takes far longer than using it, and each release writes everyone's labels again.
const label = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
export const dayMonth = (iso: string) => {
  const day = new Date(`${iso}T00:00:00Z`);
  // format() throws on a date that isn't one, which would stop the whole release
  return Number.isNaN(day.getTime()) ? "Invalid Date" : label.format(day);
};

/** The last 30 days, or null while there are fewer than three to draw. `of`: how many are ranked. */
export function raceOf(p: Person, people: Person[], of: number): Race | null {
  const all = p.gh?.history ?? [];
  const last = all.at(-1)?.[0];
  if (!p.gh?.rank || !last) return null;
  const ago = (day: string) => (Date.parse(last) - Date.parse(day)) / DAY;
  const mine = all.filter(([day]) => ago(day) <= SPAN);
  if (mine.length < 3) return null;

  const ranks = mine.map(([, r]) => r);
  const best = Math.min(...ranks);
  const worst = Math.max(...ranks);
  const close = worst - best < CLOSE;
  // a place of air on both sides, and never so few rows that one step looks like a leap
  let from = close ? Math.max(1, best - 1) : best;
  let to = close ? Math.min(of, worst + 1) : worst;
  while (to - from + 1 < Math.min(ROWS, of)) {
    if (to < of) to++;
    if (to - from + 1 < ROWS && from > 1) from--;
  }

  const runner = (q: Person, on: Map<string, number>): Runner => ({
    id: q.id,
    name: displayName(q.name),
    avatar: q.avatar,
    ranks: mine.map(([day]) => on.get(day) ?? null),
  });
  const others = close
    ? people
        .filter((q) => {
          const r = q.gh?.rank;
          return q.id !== p.id && r != null && r >= from && r <= to;
        })
        .map((q) => runner(q, new Map(q.gh!.history)))
    : [];
  return {
    ago: mine.map(([day]) => ago(day)),
    labels: mine.map(([day]) => dayMonth(day)),
    from,
    to,
    close,
    me: { ...runner(p, new Map(mine)), ranks },
    others,
  };
}

export type Point = { x: number; y: number };

/**
 * A smooth line through every point that never goes past one: flat at a best or worst day, so it can't show a rank nobody
 * held (monotone cubic). Each move takes the whole way between two days, as gently as it can.
 */
export function pathOf(points: Point[]): string {
  const n = points.length;
  if (n < 2) return "";
  const dx = (i: number) => points[i + 1]!.x - points[i]!.x;
  const slope = (i: number) => (points[i + 1]!.y - points[i]!.y) / dx(i);
  const lean = points.map((_, i) => {
    if (!i || i === n - 1) return 0;
    const [a, b] = [slope(i - 1), slope(i)];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  const r = (v: number) => Math.round(v * 10) / 10;
  let d = `M${points[0]!.x} ${points[0]!.y}`;
  for (let i = 0; i < n - 1; i++) {
    const [p, q] = [points[i]!, points[i + 1]!];
    const t = dx(i) * 0.4;
    d += `C${r(p.x + t)} ${r(p.y + lean[i]! * t)} ${r(q.x - t)} ${r(q.y - lean[i + 1]! * t)} ${q.x} ${q.y}`;
  }
  return d;
}

/**
 * The readings to draw in `width` px: today, the first, and as many evenly spread between them as leave each move `gap` px
 * to happen in. More would only make every line steeper.
 */
export function spread(ago: number[], width: number, gap: number): number[] {
  const span = ago[0]!;
  const n = Math.max(1, Math.min(ago.length - 1, Math.floor(width / gap)));
  const picked = new Set<number>();
  for (let k = 0; k <= n; k++) {
    const want = span * (1 - k / n);
    let near = 0;
    for (const i of ago.keys())
      if (Math.abs(ago[i]! - want) <= Math.abs(ago[near]! - want)) near = i;
    picked.add(near);
  }
  return [...picked].sort((x, y) => x - y);
}
