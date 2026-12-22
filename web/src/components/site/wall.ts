// The footer's wall: the footer's content sits on brick, exactly one brick for every student, edge to edge. No DOM:
// wall-view.tsx measures the footer and puts this on a canvas. Everything is in the river's cells (4 CSS px, 3 on
// phones), because on the boards the river's floor lies straight on this wall.
import { noise1, smooth } from "@/components/pixel/sky-model";

export type Brick = { x: number; y: number; w: number };
export type Box = { x: number; y: number; w: number; h: number };

/** a course's height, mortar included, so n bricks about twice as long as they are high cover the wall */
export const courseFor = (n: number, w: number, h: number) =>
  Math.min(14, Math.max(4, Math.round(Math.sqrt((w * h) / (2 * n)))));

/**
 * Exactly n bricks over w by h: courses alternate between whole bricks and a half brick at each end, and the few left
 * over are made by cutting a brick in two, as a bricklayer does. Laid from the foot up, so any part course is the top
 * one, in the floor's shadow.
 */
export function layWall(n: number, w: number, h: number) {
  const uy = courseFor(n, w, h);
  const c = Math.ceil(h / uy);
  const odd = Math.floor(c / 2);
  const m = Math.floor((n - odd) / c);
  if (m < 2) return { uy, bricks: [] as Brick[] };
  const spare = n - odd - c * m;
  const bricks: Brick[] = [];
  for (let row = 0; row < c; row++) {
    const cuts = [0];
    for (let i = 1; i <= m; i++) {
      const at = row % 2 ? i - 0.5 : i;
      if (at < m) cuts.push(Math.round((at * w) / m));
    }
    // the spare bricks spread over the courses, never two in one, away from the ends
    if (Math.floor(((row + 1) * spare) / c) > Math.floor((row * spare) / c)) {
      const i = 1 + (hash(`cut ${row}`) % Math.max(1, cuts.length - 2));
      cuts.splice(i, 0, Math.round((cuts[i - 1] + cuts[i]) / 2));
    }
    cuts.push(w);
    for (let i = 1; i < cuts.length; i++)
      bricks.push({
        x: cuts[i - 1],
        w: cuts[i] - cuts[i - 1],
        y: h - (row + 1) * uy,
      });
  }
  return { uy, bricks };
}

/** a steady number for a string (FNV-1a) */
export function hash(s: string) {
  let v = 0x811c9dc5;
  for (let i = 0; i < s.length; i++)
    v = Math.imul(v ^ s.charCodeAt(i), 0x01000193);
  return (v ^ (v >>> 15)) >>> 0;
}

const rgb = (h: string) =>
  [1, 3, 5].map((i) => Number.parseInt(h.slice(i, i + 2), 16));
// the podium's clay in the shade of the floor: deep and close in tone, so cream text reads on any brick or joint
const FACE = ["#893824", "#863623", "#8d3a26", "#833421"].map(rgb);
const LIT = rgb("#933f2a");
const SHADE = rgb("#7b3320");
const MORTAR = rgb("#732e1d");
const BLUE = ["#86a2f8", "#2f5bea", "#1f3fae"].map(rgb);
const UNDER = ["#4f1d12", "#672817"].map(rgb); // the floor's shadow on the first course
// the ghat's stone by day, from the river's own ramp (sky-model.ts)
const FLOOR = ["#e2d3b5", "#d3c19e", "#c8b390", "#ab936f", "#84705a"].map(rgb);

/** the whole wall, one pixel per cell; `me` is the student whose brick is blue, on a brick no words cover */
export function paintWall(
  n: number,
  w: number,
  h: number,
  me: string | null,
  words: Box[] = [],
) {
  const out = new Uint8ClampedArray(w * h * 4);
  const set = (x: number, y: number, c: number[]) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    out.set([c[0], c[1], c[2], 255], (y * w + x) * 4);
  };
  const { uy, bricks } = layWall(n, w, h);
  const clear = bricks.filter(
    (b) =>
      b.y >= 2 &&
      b.x > 0 &&
      b.x + b.w < w &&
      !words.some(
        (t) =>
          b.x < t.x + t.w + 2 &&
          b.x + b.w > t.x - 2 &&
          b.y < t.y + t.h + 1 &&
          b.y + uy > t.y - 1,
      ),
  );
  const mine = me && clear.length ? clear[hash(me) % clear.length] : null;

  bricks.forEach((b, i) => {
    const [lit, face, shade] =
      b === mine ? BLUE : [LIT, FACE[hash(`brick ${i}`) % FACE.length], SHADE];
    for (let j = 0; j < uy; j++)
      for (let q = 0; q < b.w; q++)
        set(
          b.x + q,
          b.y + j,
          j === uy - 1 || q === b.w - 1
            ? MORTAR
            : j === 0
              ? lit
              : q === b.w - 2
                ? shade
                : face,
        );
  });
  for (let x = 0; x < w; x++) {
    set(x, 0, UNDER[0]);
    set(x, 1, UNDER[1]);
  }
  return { w, h, out, found: mine !== null };
}

/** rows of the floor: how far it takes to come out of the page's white, then the slab the river scene's cat runs on */
const RISE = 24;
const SLAB = 9;
export const FLOOR_H = RISE + SLAB;
/** the river's 4 by 4 ordered dither, as thresholds */
const DITHER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(
  (v) => (v + 0.5) / 16,
);

/**
 * The ghat's floor for pages without the river: the step behind it comes out of the page's white along the hero's kind of
 * edge (broad, uneven, dithered), then the slab as the run draws it (features/run/run-scene.ts). In CSS px, not cells,
 * because the dither is finer than a cell.
 */
export function paintFloor(cells: number, px: number) {
  const w = cells * px;
  const h = FLOOR_H * px;
  const out = new Uint8ClampedArray(w * h * 4);
  const broad = noise1(41);
  const fine = noise1(42);
  const STEPS = 14;
  for (let y = 0; y < FLOOR_H; y++)
    for (let x = 0; x < cells; x++) {
      const s = y - RISE;
      const grain = hash(`${x} ${y}`) % 100;
      let c = 2;
      let v = 1;
      if (s < 0) {
        const to = RISE * (0.55 + broad(x / 14) * 0.4) + fine(x / 4) * 1.2;
        v = smooth(RISE + 1 - to, RISE + 1, y) ** 1.2;
        if (s === -1) c = 3;
      } else if (s === 0) c = 0;
      else if (s === 1) c = 1;
      else if (s === 4 || (x + (s < 4 ? 0 : 20)) % 40 === 0) c = 3;
      if (s >= SLAB - 2) c = 4;
      const k = grain < 6 ? 0.94 : grain > 96 ? 1.04 : 1;
      const [r, g, b] = FLOOR[c];
      const lo = Math.floor(v * STEPS);
      for (let j = 0; j < px; j++)
        for (let i = 0; i < px; i++) {
          const X = x * px + i;
          const Y = y * px + j;
          const up = v * STEPS - lo > DITHER[((Y & 3) << 2) | (X & 3)] ? 1 : 0;
          const o = (Y * w + X) * 4;
          out[o] = r * k;
          out[o + 1] = g * k;
          out[o + 2] = b * k;
          out[o + 3] = ((lo + up) / STEPS) * 255;
        }
    }
  return { w, h, out };
}
