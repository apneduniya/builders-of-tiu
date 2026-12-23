import type { Pal } from "./sky-palette";
import type { Phase } from "./sky-phase";

// The top three's plinths, drawn into the hero scene on its own grid (one cell = --sky-px CSS px) so they belong to the
// ghat: Kolkata's brick (the builder emblem's clay) under a lime-plaster coping, standing straight on the ghat
// in the ghat's own colours, the place cut into a medal plaque, and a shadow on the steps. Light comes from the top
// left like the emblems; edges are the brick's own darkest tone, never black. The place is a gold, silver or bronze
// plaque, so the three differ by more than height.

export type Plinth = {
  x: number;
  y: number;
  w: number;
  h: number;
  place: number;
  /** a number cut into a gold plaque twice the size, instead of a place (features/welcome) */
  mark?: string;
};

type Brick = {
  face: string[]; // a few close clays, picked per brick
  lit: string; // top row of a brick
  shade: string; // right end of a brick
  deep: string; // the darkest clay: the plinth's right edge, soot
  mortar: string;
  joint: string; // where mortar lines meet
  lime: string; // coping and tablet
  limeLit: string;
  limeSh: string;
  light: number; // how lit the medal plaques are at this hour
  glow: number; // how brightly the places shine after dark (0 by day)
  shadow: number; // how much the plinth darkens the steps beside it
};

// day from the builder emblem (#E8896A, #C9573A, #9C3F27, #5A2416); the others shift with the sky like the ghat does
const BRICK: Record<Phase, Brick> = {
  day: {
    glow: 0,
    light: 1,
    face: ["#c9573a", "#c15236", "#cf5f40"],
    lit: "#e8896a",
    shade: "#9c3f27",
    deep: "#5a2416",
    mortar: "#c2aa8c",
    joint: "#8e7659",
    lime: "#f2ebdc",
    limeLit: "#fbf7ee",
    limeSh: "#d3c6ad",
    shadow: 0.8,
  },
  dawn: {
    glow: 0,
    light: 0.96,
    face: ["#cc5e45", "#c4583f", "#d2664c"],
    lit: "#ef9a7e",
    shade: "#a0483a",
    deep: "#5e2a1e",
    mortar: "#ccb09a",
    joint: "#98786a",
    lime: "#f6e6d6",
    limeLit: "#fdf3e8",
    limeSh: "#d9c1ad",
    shadow: 0.8,
  },
  dusk: {
    glow: 0,
    light: 0.8,
    face: ["#9f4636", "#974131", "#a84d3c"],
    lit: "#c9725a",
    shade: "#7a3430",
    deep: "#4a2026",
    mortar: "#a08075",
    joint: "#6e5554",
    lime: "#d8b8a6",
    limeLit: "#e8cbb6",
    limeSh: "#b09080",
    shadow: 0.78,
  },
  night: {
    glow: 1,
    light: 0.6,
    face: ["#5f3a48", "#583542", "#66404e"],
    lit: "#7c5462",
    shade: "#462a38",
    deep: "#2c1a27",
    mortar: "#575470",
    joint: "#3a384f",
    lime: "#8d8ca6",
    limeLit: "#a09fb8",
    limeSh: "#6c6b86",
    shadow: 0.72,
  },
};

// the place's medal as a plaque: lit edge, face, shaded edge, and the cut of the number
const MEDAL: Record<number, [string, string, string, string]> = {
  1: ["#ffe27a", "#e6b73a", "#b8871c", "#6e4a00"],
  2: ["#f4f6f9", "#c9d0da", "#9aa3b0", "#4f5764"],
  3: ["#f2b585", "#c98a52", "#9c5f2f", "#55300f"],
};
// the colour each place shines in after dark: warm gold, cool white, amber
const GLOW: Record<number, string> = {
  1: "#ffe9a3",
  2: "#eef3ff",
  3: "#ffc58c",
};
const hex = (v: number[]) =>
  `#${v.map((c) => Math.round(c).toString(16).padStart(2, "0")).join("")}`;
const rgbOf = (h: string) =>
  [1, 3, 5].map((i) => Number.parseInt(h.slice(i, i + 2), 16));
/** a towards b by f */
const mix = (a: string, b: string, f: number) => {
  const x = rgbOf(a);
  const y = rgbOf(b);
  return hex(x.map((v, i) => v + (y[i] - v) * f));
};
const dim = (hex: string, k: number) =>
  `#${[1, 3, 5]
    .map((i) =>
      Math.round(Number.parseInt(hex.slice(i, i + 2), 16) * k)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;

const DIGITS: Record<string, string[]> = {
  0: ["111", "101", "101", "101", "111"],
  1: ["010", "110", "010", "010", "111"],
  // a 2 drawn with a flat middle bar: the diagonal version read as a Z
  2: ["111", "001", "111", "100", "111"],
  3: ["111", "001", "011", "001", "111"],
  4: ["101", "101", "111", "001", "001"],
  // open at the foot: closed, it read as an S
  5: ["111", "100", "110", "001", "110"],
  6: ["111", "100", "111", "101", "111"],
  7: ["111", "001", "001", "010", "010"],
  8: ["111", "101", "111", "101", "111"],
  9: ["111", "101", "111", "001", "111"],
};
/** a gold plaque for a number of one's own, whatever it is */
const medalOf = (p: Plinth) => (p.mark ? 1 : p.place);

type Put = {
  set(x: number, y: number, c: string): void;
  get(x: number, y: number): [number, number, number, number];
  dim(x: number, y: number, k: number): void;
  /** light of colour c falling on (x, y) with strength k in 0..1: brightens what is there, or shows as haze over clear
   * space. Optional: a host without it gets the lit numbers and no haze. */
  glow?(x: number, y: number, c: [number, number, number], k: number): void;
};

function rng(seed: number) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function drawPlinths(
  px: Put,
  plinths: Plinth[],
  pal: Pal,
  phase: Phase,
) {
  const B = BRICK[phase];
  // a short shadow along the tread to the right of each footing, drawn first so a neighbour covers it
  for (const p of plinths) {
    const foot = p.y + p.h;
    for (let i = 1; i < 4; i++) {
      px.dim(p.x + p.w + i, foot - 1, B.shadow);
      if (i < 3) px.dim(p.x + p.w + i, foot - 2, B.shadow + 0.08);
    }
  }
  const plates = plinths.map((p) => plinth(px, p, pal, B));
  // after dark, a soft haze of each place's light around its plaque, drawn last so it also falls on a neighbour, and
  // painted into this keyframe so it fades with the scene's light like the numbers do
  if (B.glow > 0 && px.glow)
    plates.forEach((pl, n) => {
      if (!pl) return;
      const c = rgbOf(GLOW[medalOf(plinths[n])] ?? GLOW[3]);
      const R = 11;
      for (let y = Math.floor(pl.cy - R); y <= pl.cy + R; y++)
        for (let x = Math.floor(pl.cx - R); x <= pl.cx + R; x++) {
          // the plate itself stays crisp
          if (
            x >= pl.tx &&
            x < pl.tx + pl.tw &&
            y >= pl.ty &&
            y < pl.ty + pl.th
          )
            continue;
          const d = Math.hypot(x + 0.5 - pl.cx, (y + 0.5 - pl.cy) * 1.1) / R;
          if (d >= 1) continue;
          px.glow?.(
            x,
            y,
            c as [number, number, number],
            0.85 * B.glow * (1 - d) ** 1.6,
          );
        }
    });
}

type Plate = {
  tx: number;
  ty: number;
  tw: number;
  th: number;
  cx: number;
  cy: number;
};

function plinth(px: Put, p: Plinth, _pal: Pal, B: Brick): Plate | null {
  const r = rng(p.place * 131 + 7);
  const { x, y, w, h } = p;
  const rect = (x0: number, y0: number, ww: number, hh: number, c: string) => {
    for (let j = 0; j < hh; j++)
      for (let i = 0; i < ww; i++) px.set(x0 + i, y0 + j, c);
  };

  // the brick stands straight on the ghat's tread (no footing slab: the ghat itself is the stone)
  const fy = y + h;

  // brick body, courses of two rows plus a mortar row, laid from the footing up so the bottom course is whole
  const top = y + 2; // under the coping
  rect(x, top, w, fy - top, B.mortar);
  const BL = 6; // brick length in cells, plus one of mortar
  for (let c = 0, yb = fy - 2; yb > top - 2; c++, yb -= 3) {
    const off = c % 2 ? -Math.floor((BL + 1) / 2) : 0;
    for (let bx = x + off; bx < x + w; bx += BL + 1) {
      const face =
        r() < 0.12 ? B.shade : B.face[Math.floor(r() * B.face.length)];
      for (let i = 0; i < BL; i++) {
        const cx = bx + i;
        if (cx < x || cx >= x + w) continue;
        const end = i === BL - 1 || cx === x + w - 1;
        if (yb >= top) px.set(cx, yb, end ? face : r() < 0.06 ? face : B.lit);
        if (yb + 1 >= top) px.set(cx, yb + 1, end ? B.shade : face);
      }
      // mortar meets mortar: the darkest point of the wall
      const jx = bx + BL;
      if (jx >= x && jx < x + w && yb + 2 < fy) px.set(jx, yb + 2, B.joint);
    }
  }
  // right edge in the clay's darkest tone, a line of shade under the coping
  for (let j = top; j < fy; j++) px.set(x + w - 1, j, B.deep);
  for (let i = 0; i < w; i++) px.dim(x + i, top, 0.78);

  // coping: lime plaster a cell proud on each side
  rect(x - 1, y, w + 2, 2, B.lime);
  rect(x - 1, y, w + 2, 1, B.limeLit);
  px.set(x + w, y, B.limeSh);
  px.set(x + w, y + 1, B.limeSh);

  // the place, cut into a medal plaque set in the brick (5 by 7 cells, in a ring of mortar)
  // after dark the plate sits darker so the lit number reads against it, like a backlit sign
  const [mLit, mFace, mShade, mCut] = (MEDAL[medalOf(p)] ?? MEDAL[3]).map((c) =>
    dim(c, B.light * (1 - 0.5 * B.glow)),
  );
  // each digit is three cells wide with a cell between; one's own number is cut twice as large
  const text = p.mark ?? String(p.place);
  const k = p.mark ? 2 : 1;
  const tw = (4 * text.length + 1) * k;
  const th = 7 * k;
  const tx = x + Math.floor((w - 1 - tw) / 2);
  const ty = p.mark
    ? top + Math.floor((fy - top - th) / 2)
    : top + Math.max(1, Math.min(2, fy - top - th - 1));
  if (fy - ty >= th) {
    rect(tx - 1, ty - 1, tw + 2, th + 2, B.mortar);
    rect(tx, ty, tw, th, mFace);
    rect(tx, ty, tw, 1, mLit);
    rect(tx, ty + 1, 1, th - 2, mLit);
    rect(tx + tw - 1, ty + 1, 1, th - 1, mShade);
    rect(tx, ty + th - 1, tw, 1, mShade);
    // after dark the number shines in its medal's colour (the haze around it is drawn in drawPlinths)
    const g = B.glow;
    const glow = GLOW[medalOf(p)] ?? GLOW[3];
    const cut = g > 0 ? mix(mCut, glow, 0.35 + 0.65 * g) : mCut;
    [...text].forEach((n, at) => {
      (DIGITS[n] ?? []).forEach((row, j) => {
        [...row].forEach((bit, i) => {
          if (bit === "1")
            rect(tx + (1 + at * 4 + i) * k, ty + (1 + j) * k, k, k, cut);
        });
      });
    });
    return { tx, ty, tw, th, cx: tx + tw / 2, cy: ty + th / 2 };
  }
  return null;
}
