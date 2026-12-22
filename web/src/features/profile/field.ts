// The scorecard's drawing of the board (pure, tested): a square per student, in columns of about a quarter BQ.
import { LEVEL_FLOOR } from "@/lib/levels";
import type { Level } from "@/lib/types";

export const STEP = 0.25; // BQ per column: 40 columns from 0 to 10, and every level starts on a column's edge
export const COLS = 10 / STEP;
/** squares to a line (two on phones, see the stylesheet) */
const LINE = 3;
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

export type Field = {
  /** per column, the places in `all` standing there (or OPEN), lowest first */
  cols: number[][];
  levels: { level: Level; from: number; to: number; count: number }[];
  me: number;
  /** whether the next step leaves the column, so has an open square */
  to: boolean;
};

/**
 * `all`: everyone in board order; `me`: this person's place in it; `to`: what their next step earns.
 * Further right is always higher. A line short of squares takes the next people up from the columns beside it, so the
 * bottom line has no holes that would read as uneven spacing.
 */
export function fieldOf(
  all: Standing[],
  me: number,
  to?: { bq: number; rank: number },
): Field {
  const cols = Array.from({ length: COLS }, (): number[] => []);
  for (let i = all.length - 1; i >= 0; i--) cols[home(all[i]!)]!.push(i);
  const levels = LEVELS.map((l) => ({
    ...l,
    count: cols.slice(l.from, l.to).reduce((n, c) => n + c.length, 0),
  }));
  if (to) {
    // those from `rank` down in board order would stand below them
    const c = cols[Math.max(home(all[me]!), col(to.bq))]!;
    const above = c.findIndex((i) => i < to.rank - 1);
    c.splice(above < 0 ? c.length : above, 0, OPEN);
  }
  const empty = cols.map((c) => !c.length); // nobody has this BQ: a gap that stays
  for (const l of LEVELS)
    for (let c = l.from; c < l.to; c++)
      for (let d = c + 1; d < l.to && !empty[c] && !empty[d]; d++)
        while (cols[c]!.length < LINE && cols[d]!.length)
          cols[c]!.push(cols[d]!.shift()!);
  const at = (who: number) => cols.findIndex((c) => c.includes(who));
  // too small a move to draw
  if (to && at(OPEN) <= at(me)) return fieldOf(all, me);
  return { cols, levels, me, to: !!to };
}

export type Side = "up" | "left" | "right" | "down";
/** A marked square and what points at it. Everything is in squares, from its level's start and up from the axis. */
export type Mark = {
  from: number;
  x: number;
  y: number;
  side: Side;
  /** the photo's or the rank's lower left corner; the pointer's 12px come on top. Null when there is no room for it. */
  box: { x: number; y: number } | null;
};
export type Layout = {
  /** the columns as they stand, bottom line first, with the marked squares where their pointers reach them */
  cols: number[][];
  me: Mark;
  to?: Mark;
  /** squares of room needed above the tallest pile */
  head: number;
};

/** Sizes in squares, for three to a line (squares of 9 to 6px) and two to a line (6 to 3px). `gap`: the pointer's 12px,
 * at the largest and smallest square. */
const SIZES = {
  3: { face: [4, 4], rank: [6, 3], gap: [1.3, 2] },
  2: { face: [6, 6], rank: [9, 4], gap: [2, 4] },
} as const;
export type Per = keyof typeof SIZES;
type Box = { l: number; r: number; b: number; t: number };
const meet = (a: Box, b: Box) =>
  a.l < b.r && b.l < a.r && a.b < b.t && b.b < a.t;

/**
 * Where the photo and the next rank go, by what is around their squares: above when there is room, beside a pile that is
 * already the tallest (so the drawing doesn't grow for it), else above all the same. Squeezed between taller piles, the
 * photo goes under the axis and takes the rank with it.
 */
export function layoutOf(field: Field, per: Per): Layout {
  const { face, rank, gap } = SIZES[per];
  const cols = field.cols.map((c) => [...c]);
  // the skyline, a square at a time; levels stand further apart than this, never closer
  const sky = cols.flatMap((c) =>
    Array.from({ length: per }, (_, p) => Math.ceil((c.length - p) / per)),
  );
  const top = Math.max(...sky);
  const over = (l: number, r: number) =>
    Math.max(
      0,
      ...sky.slice(Math.max(0, Math.floor(l)), Math.max(0, Math.ceil(r))),
    );

  type Spot = { c: number; p: number; y: number; side: Side; box: Box };
  function spot(who: number, [w, h]: readonly [number, number], taken: Box[]) {
    const c = cols.findIndex((x) => x.includes(who));
    const n = cols[c]!.length;
    const own = cols[c]!.indexOf(who);
    // on a single line everyone keeps their place; in a pile they may stand where they can be seen
    const spots = n <= per ? [own] : Array.from({ length: per }, (_, p) => p);
    const free = (s: Spot) =>
      s.box.l >= 0 &&
      s.box.r <= sky.length &&
      over(s.box.l, s.box.r) <= s.box.b &&
      !taken.some((t) => meet(t, s.box));
    // the pointer is wider than a small square: best with nothing taller beside it, and on phones only then
    // (there is white space between levels, so only their own level's squares count)
    const level = LEVELS.findLast((l) => l.from <= c)!;
    const roomy = (s: Spot) =>
      over(
        Math.max(level.from * per, c * per + s.p - 1),
        Math.min(level.to * per, c * per + s.p + 2),
      ) <=
      s.y + 1;
    const above: Spot[] = [];
    // centred first, then slid along as far as the pointer still meets it
    for (let d = 0; d <= w / 2 - 1; d += 0.5)
      for (const p of spots)
        for (const x of d ? [d, -d] : [0]) {
          const y = sky[c * per + p]! - 1;
          const l = c * per + p + 0.5 - w / 2 + x;
          const b = y + 1 + gap[0];
          above.push({
            c,
            p,
            y,
            side: "up",
            box: { l, r: l + w, b, t: b + h },
          });
        }
    const beside = (["right", "left"] as const).flatMap((side) => {
      const p = side === "right" ? Math.min(per, n) - 1 : 0;
      if (!spots.includes(p)) return [];
      const x = c * per + p;
      return Array.from({ length: sky[x]! }, (_, i): Spot => {
        const y = sky[x]! - 1 - i;
        const b = Math.max(0, y + 0.5 - h / 2);
        const l = side === "right" ? x + 1 : x - gap[1] - w;
        return { c, p, y, side, box: { l, r: l + gap[1] + w, b, t: b + h } };
      });
    });
    const low = (s: Spot) => s.box.t <= top + 2;
    const fits = above.filter((s) => free(s) && (per === 3 || roomy(s)));
    return (
      fits.find((s) => low(s) && roomy(s)) ??
      fits.find(low) ??
      beside.find((s) => low(s) && free(s)) ??
      fits[0]
    );
  }
  const from = (c: number) => LEVELS.findLast((l) => l.from <= c)!.from;
  const put = (who: number, c: number, i: number) => {
    const list = cols[c]!;
    list.splice(list.indexOf(who), 1);
    list.splice(i, 0, who);
  };
  const mark = (who: number, s: Spot): Mark => {
    put(who, s.c, s.y * per + s.p);
    const start = from(s.c) * per;
    // the box beside a pile was tested with the widest pointer; it stands right after its own 12px
    const x =
      s.side === "right"
        ? s.c * per + s.p + 1
        : s.side === "left"
          ? s.c * per + s.p
          : s.box.l;
    return {
      from: from(s.c),
      x: s.c * per + s.p - start,
      y: s.y,
      side: s.side,
      box: { x: x - start, y: s.side === "up" ? s.y + 1 : s.box.b },
    };
  };

  const mine = spot(field.me, face, []);
  if (!mine) {
    const under = (who: number): Mark => {
      const c = cols.findIndex((x) => x.includes(who));
      const p = Math.min(cols[c]!.indexOf(who), per - 1);
      put(who, c, p);
      const x = (c - from(c)) * per + p;
      return { from: from(c), x, y: 0, side: "down", box: { x, y: 0 } };
    };
    return {
      cols,
      me: under(field.me),
      to: field.to ? under(OPEN) : undefined,
      head: 0,
    };
  }
  const me = mark(field.me, mine);
  if (!field.to) return { cols, me, head: Math.max(0, mine.box.t - top) };
  // the rank keeps clear of the photo, and of this person's square and pointer
  const x = mine.c * per + mine.p;
  const theirs = spot(OPEN, rank, [
    {
      ...mine.box,
      b: Math.min(mine.box.b, mine.y),
      l: mine.box.l - 0.5,
      r: mine.box.r + 0.5,
    },
    { l: x - 1, r: x + 2, b: mine.y, t: mine.y + 1 + gap[1] },
  ]);
  const head = Math.max(0, mine.box.t - top, (theirs?.box.t ?? 0) - top);
  if (theirs) return { cols, me, to: mark(OPEN, theirs), head };
  // no room for the rank: the open square alone, where it can be seen; the plate below says the rank
  const c = cols.findIndex((q) => q.includes(OPEN));
  const n = cols[c]!.length;
  const i = n <= per ? cols[c]!.indexOf(OPEN) : n - 1;
  put(OPEN, c, i);
  return {
    cols,
    me,
    to: {
      from: from(c),
      x: (c - from(c)) * per + (i % per),
      y: Math.floor(i / per),
      side: "up",
      box: null,
    },
    head,
  };
}

/**
 * The student nearest a point: `x` in squares from the left of a level's first column, `up` in lines from the axis.
 * `cols`: that level's columns. Null beside the drawing.
 */
export function nearest(
  cols: number[][],
  x: number,
  up: number,
  per: number,
): { col: number; k: number } | null {
  const c = Math.floor(x / per);
  const n = cols[c]?.length ?? 0;
  if (!n) return null;
  const pos = Math.floor(x - c * per);
  const line = Math.min(Math.ceil(n / per) - 1, Math.max(0, Math.floor(up)));
  return { col: c, k: Math.min(n - 1, line * per + pos) };
}
