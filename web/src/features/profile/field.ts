// The scorecard's drawing of the board (pure, tested): a square per student, in columns of a quarter BQ.
import { LEVEL_FLOOR } from "@/lib/levels";
import type { Level } from "@/lib/types";

export const STEP = 0.25; // BQ per column: 40 columns from 0 to 10, and every level starts on a column's edge
export const COLS = 10 / STEP;
const col = (bq: number) =>
  Math.max(0, Math.min(COLS - 1, Math.floor(bq / STEP + 1e-9)));
const LEVELS = LEVEL_FLOOR.map(([level, at], i) => ({
  level,
  from: at / STEP,
  to: (LEVEL_FLOOR[i + 1]?.[1] ?? 10) / STEP,
}));
/** BQ is rounded, levels are not: a Builder at 7.97 reads "8.0", and still stands with the builders. */
function home(p: Standing) {
  const l = LEVELS.find((x) => x.level === p.level)!;
  return Math.max(l.from, Math.min(l.to - 1, col(p.bq)));
}

export type Standing = { bq: number; level: Level };

/** The open square in a column: where this person would stand. */
export const OPEN = -1;

/** A place on the drawing: its column, and which square of the bottom line. */
export type Place = { col: number; pos: number };

export type Field = {
  /** per column, the places in `all` standing there (or OPEN), bottom line first, left to right */
  cols: number[][];
  levels: { level: Level; from: number; to: number; count: number }[];
  me: Place;
  /** where the next step lands; undefined when it doesn't leave the column */
  to?: Place;
};

/**
 * `all`: everyone in board order; `me`: this person's place in it; `to`: the BQ their next step earns.
 * They stand on the bottom line, second from the left (first when alone), so a pointer under the axis touches
 * their own square however tall the column is.
 */
export function fieldOf(all: Standing[], me: number, to?: number): Field {
  const cols = Array.from({ length: COLS }, (): number[] => []);
  all.forEach((p, i) => {
    if (i !== me) cols[home(p)]!.push(i);
  });
  const mine = home(all[me]!);
  const pos = Math.min(1, cols[mine]!.length);
  cols[mine]!.splice(pos, 0, me);
  const levels = LEVELS.map((l) => ({
    ...l,
    count: cols.slice(l.from, l.to).reduce((n, c) => n + c.length, 0),
  }));
  const end = to === undefined ? mine : Math.max(mine, col(to));
  if (end === mine) return { cols, levels, me: { col: mine, pos } };
  const open = Math.min(1, cols[end]!.length);
  cols[end]!.splice(open, 0, OPEN); // after the counts: nobody stands there yet
  return {
    cols,
    levels,
    me: { col: mine, pos },
    to: { col: end, pos: open },
  };
}

/** The student nearest a point: `x` in columns from the left, `up` in lines from the axis. Null over an empty column. */
export function nearest(
  cols: number[][],
  x: number,
  up: number,
  /** squares to a line, and how much of a column's width they cover (0 to 1) */
  per: number,
  fill: number,
): { col: number; k: number } | null {
  const c = Math.floor(x);
  const n = cols[c]?.length ?? 0;
  if (!n) return null;
  const pos = Math.min(per - 1, Math.floor(((x - c) / fill) * per));
  const line = Math.min(Math.ceil(n / per) - 1, Math.max(0, Math.floor(up)));
  return { col: c, k: Math.min(n - 1, line * per + pos) };
}
