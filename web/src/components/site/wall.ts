// The footer's wall: edge to edge, level under a lime coping, with exactly one brick for every student and the site's
// name painted across it. No DOM: wall-view.tsx puts it on a canvas at the window's width. Everything is in scene cells;
// one cell is `px` CSS px, always whole.

export type WallSize = {
  /** the narrowest window this is for */
  min: number;
  px: number;
  /** a course's height with its mortar */
  uy: number;
  /** a brick's usual length, and the window (in cells) it is reckoned at */
  len: number;
  at: number;
  /** the name: cells per stroke unit, and its lines */
  k: number;
  lines: string[];
};
const ONE = ["BUILDERS OF TIU"];
const TWO = ["BUILDERS", "OF TIU"];
/** widest first */
export const WALLS: WallSize[] = [
  { min: 2200, px: 6, uy: 5, len: 13, at: 427, k: 3, lines: ONE },
  { min: 1720, px: 5, uy: 5, len: 13, at: 384, k: 3, lines: ONE },
  { min: 1120, px: 4, uy: 5, len: 13, at: 360, k: 3, lines: ONE },
  { min: 720, px: 4, uy: 4, len: 9, at: 200, k: 2, lines: ONE },
  { min: 0, px: 3, uy: 3, len: 8.5, at: 130, k: 2, lines: TWO },
];
/** the coping on top: lit edge, face, underside */
export const COPING = 4;

// a sign painter's capitals: 2-cell strokes, 9 cells tall
const GLYPHS: Record<string, string[]> = {
  B: [
    "111110",
    "110011",
    "110011",
    "110011",
    "111110",
    "110011",
    "110011",
    "110011",
    "111110",
  ],
  U: [
    "110011",
    "110011",
    "110011",
    "110011",
    "110011",
    "110011",
    "110011",
    "110011",
    "011110",
  ],
  I: ["11", "11", "11", "11", "11", "11", "11", "11", "11"],
  L: [
    "11000",
    "11000",
    "11000",
    "11000",
    "11000",
    "11000",
    "11000",
    "11111",
    "11111",
  ],
  D: [
    "111110",
    "110011",
    "110011",
    "110011",
    "110011",
    "110011",
    "110011",
    "110011",
    "111110",
  ],
  E: [
    "11111",
    "11111",
    "11000",
    "11000",
    "11110",
    "11000",
    "11000",
    "11111",
    "11111",
  ],
  R: [
    "111110",
    "110011",
    "110011",
    "110011",
    "111110",
    "110110",
    "110011",
    "110011",
    "110011",
  ],
  S: [
    "011111",
    "111111",
    "110000",
    "110000",
    "011110",
    "000011",
    "000011",
    "111111",
    "111110",
  ],
  O: [
    "011110",
    "110011",
    "110011",
    "110011",
    "110011",
    "110011",
    "110011",
    "110011",
    "011110",
  ],
  F: [
    "11111",
    "11111",
    "11000",
    "11000",
    "11110",
    "11000",
    "11000",
    "11000",
    "11000",
  ],
  T: [
    "111111",
    "111111",
    "001100",
    "001100",
    "001100",
    "001100",
    "001100",
    "001100",
    "001100",
  ],
  " ": ["000", "000", "000", "000", "000", "000", "000", "000", "000"],
};
const TALL = 9;
const wide = (s: string) =>
  [...s].reduce((n, c) => n + GLYPHS[c][0].length + 1, -1);

const nameTall = (s: WallSize) => (s.lines.length * (TALL + 2) - 2) * s.k;

/** courses: enough for bricks of the usual length, and for the name with two clear courses above and below */
export const coursesFor = (s: WallSize, n: number) =>
  Math.max(Math.round((n * s.len) / s.at), Math.ceil(nameTall(s) / s.uy) + 4);
export const heightFor = (s: WallSize, n: number) =>
  coursesFor(s, n) * s.uy + COPING;

export type Brick = { x: number; w: number; row: number };

/**
 * Exactly n bricks in a true rectangle: courses alternate between whole bricks and a half brick at each end, and the few
 * left over are made by cutting a brick in two, as a bricklayer does.
 */
export function layWall(size: WallSize, n: number, w: number) {
  const c = coursesFor(size, n);
  const odd = Math.floor(c / 2);
  const m = Math.floor((n - odd) / c);
  if (m < 2) return [];
  const spare = n - odd - c * m;
  const bricks: Brick[] = [];
  for (let row = 0; row < c; row++) {
    const cuts = [0];
    for (let i = 1; i <= m; i++) {
      const at = row % 2 ? i - 0.5 : i;
      if (at < m) cuts.push(Math.round((at * w) / m));
    }
    // the spare bricks spread over the courses, never two in one, away from the ends
    const has =
      Math.floor(((row + 1) * spare) / c) > Math.floor((row * spare) / c);
    if (has) {
      const i = 1 + (hash(`cut ${row}`) % Math.max(1, cuts.length - 2));
      cuts.splice(i, 0, Math.round((cuts[i - 1] + cuts[i]) / 2));
    }
    cuts.push(w);
    for (let i = 1; i < cuts.length; i++)
      bricks.push({ x: cuts[i - 1], w: cuts[i] - cuts[i - 1], row });
  }
  return bricks;
}

/** a steady number for a string (FNV-1a) */
export function hash(s: string) {
  let v = 0x811c9dc5;
  for (let i = 0; i < s.length; i++)
    v = Math.imul(v ^ s.charCodeAt(i), 0x01000193);
  return (v ^ (v >>> 15)) >>> 0;
}

// day clay from podium-art.ts, as [r, g, b]
const rgb = (h: string) =>
  [1, 3, 5].map((i) => Number.parseInt(h.slice(i, i + 2), 16));
const FACE = ["#c9573a", "#c15236", "#cf5f40", "#b94c32"].map(rgb);
const LIT = rgb("#dd7455");
const SHADE = rgb("#9c3f27");
const MORTAR = rgb("#a8674c");
const DEEP = rgb("#5a2416");
const LIME = ["#fdfaf3", "#f7f1e5", "#e9dfcc"].map(rgb);
const COPE = ["#f2eadb", "#e2d6bd", "#b5a383", "#7a2f1d"].map(rgb);
const BLUE = ["#86a2f8", "#2f5bea", "#1f3fae"].map(rgb);

/** the whole wall as pixels, one per cell; `me` is the student whose brick is blue */
export function paintWall(
  size: WallSize,
  n: number,
  w: number,
  me: string | null,
) {
  const { uy, k, lines } = size;
  const h = heightFor(size, n);
  const out = new Uint8ClampedArray(w * h * 4);
  const set = (x: number, y: number, c: number[]) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    out.set([c[0], c[1], c[2], 255], (y * w + x) * 4);
  };
  const joint = new Uint8Array(w * h);
  const bricks = layWall(size, n, w);

  // the name's cells, in the middle of the wall
  const ink = new Uint8Array(w * h);
  const top = COPING + Math.round((h - COPING - nameTall(size)) / 2);
  lines.forEach((line, l) => {
    let gx = Math.round((w - wide(line) * k) / 2);
    const gy = top + l * (TALL + 2) * k;
    for (const ch of line) {
      const g = GLYPHS[ch];
      for (let j = 0; j < TALL * k; j++)
        for (let i = 0; i < g[0].length * k; i++)
          if (
            g[Math.floor(j / k)][Math.floor(i / k)] === "1" &&
            gx + i >= 0 &&
            gx + i < w
          )
            ink[(gy + j) * w + gx + i] = 1;
      gx += (g[0].length + 1) * k;
    }
  });

  // yours is one of the bricks the name leaves alone, away from the wall's ends
  const yOf = (row: number) => COPING + row * uy;
  const clear = bricks.filter(
    (b) =>
      (yOf(b.row) + uy <= top || yOf(b.row) >= top + nameTall(size) + 2) &&
      b.x > w * 0.12 &&
      b.x + b.w < w * 0.88,
  );
  const mine = me && clear.length ? clear[hash(me) % clear.length] : null;

  bricks.forEach((b, i) => {
    const r = hash(`brick ${i}`);
    const [lit, face, shade] =
      b === mine ? BLUE : [LIT, FACE[r % FACE.length], SHADE];
    const y = yOf(b.row);
    for (let j = 0; j < uy; j++)
      for (let q = 0; q < b.w; q++) {
        const gap = j === uy - 1 || q === b.w - 1;
        if (gap) joint[(y + j) * w + b.x + q] = 1;
        set(
          b.x + q,
          y + j,
          gap ? MORTAR : j === 0 ? lit : q === b.w - 2 ? shade : face,
        );
      }
  });

  const drop = k > 2 ? 2 : 1;
  for (let y = COPING; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (ink[i])
        set(x, y, joint[i] ? LIME[2] : (y - COPING) % uy ? LIME[1] : LIME[0]);
      else
        for (let d = 1; d <= drop; d++)
          if (x >= d && ink[i - d * w - d]) {
            set(x, y, DEEP);
            break;
          }
    }
  // the coping in long slabs, and its shadow on the first course
  for (let x = 0; x < w; x++) {
    const seam = x % 32 === 31;
    set(x, 0, COPE[0]);
    set(x, 1, seam ? COPE[2] : COPE[1]);
    set(x, 2, seam ? COPE[2] : COPE[1]);
    set(x, 3, COPE[2]);
    set(x, COPING, COPE[3]);
  }
  return { w, h, out };
}
