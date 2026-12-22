// The hero scene's light, shared by the canvas (river-sky.tsx), the run game and the inline script that sets the text
// colour before first paint: the ramps and levels for each time of day, where the sun is at any moment of the loop,
// and whether the sky behind the hero text wants light or ink text. No DOM here, so the server can use it too.
import type { Phase } from "./sky-phase";
import { PINNED } from "./sky-phase";

// ---- colour: boat.dev's way of drawing (levels on a ramp, dithered), in our own light ----
// Each time of day has its own ramp of 21 shades from its darkest to the page's white: Kolkata's sky blue by day,
// lavender and peach at dawn, indigo to orange at dusk, deep navy at night. The ghat's stone has a ramp of its own
// (sandstone by day, grey-violet under the moon), so the coast never melts into the river. Between keyframes the
// ramps are blended, so the whole scene changes hue as the sun moves.
type Anchor = [number, string];
const MAIN: Record<Phase, Anchor[]> = {
  day: [
    [0, "#0c2236"],
    [3, "#163d5e"],
    [6, "#22618f"],
    [9, "#3a8cc4"],
    [12, "#6db5e6"],
    [15, "#a6d6f4"],
    [18, "#d9eefb"],
    [20, "#ffffff"],
  ],
  dawn: [
    [0, "#231a33"],
    [3, "#3d2f55"],
    [6, "#625078"],
    [9, "#8f7aa3"],
    [12, "#c0a4bf"],
    [15, "#ebc6bc"],
    [18, "#fbe3cc"],
    [20, "#ffffff"],
  ],
  dusk: [
    [0, "#160f2a"],
    [3, "#2a1f4a"],
    [6, "#46306a"],
    [9, "#6e4479"],
    [12, "#a8587a"],
    [14, "#d6706f"],
    [16, "#ef9668"],
    [18, "#f9c48a"],
    [20, "#ffffff"],
  ],
  night: [
    [0, "#03060e"],
    [3, "#0a1229"],
    [6, "#142246"],
    [9, "#26386a"],
    [12, "#46558c"],
    [14, "#6a6c9e"],
    [16, "#9a8fb2"],
    [18, "#cdc6dc"],
    [20, "#ffffff"],
  ],
};
const STONE: Record<Phase, Anchor[]> = {
  day: [
    [0, "#2a2118"],
    [5, "#5e4c38"],
    [9, "#8f7759"],
    [12, "#b8a07c"],
    [15, "#d6c4a2"],
    [18, "#efe5d0"],
    [20, "#ffffff"],
  ],
  dawn: [
    [0, "#2a1f22"],
    [5, "#5e4646"],
    [9, "#92706b"],
    [12, "#bf9a8d"],
    [15, "#ddbfae"],
    [18, "#f3e1d4"],
    [20, "#ffffff"],
  ],
  dusk: [
    [0, "#22161f"],
    [5, "#4f3240"],
    [9, "#84545b"],
    [12, "#b47a72"],
    [15, "#d79f88"],
    [18, "#f0cdb2"],
    [20, "#ffffff"],
  ],
  night: [
    [0, "#0b0b16"],
    [5, "#282a40"],
    [9, "#45475f"],
    [12, "#64657e"],
    [15, "#8b8ba3"],
    [18, "#c3c3d4"],
    [20, "#ffffff"],
  ],
};
export const hexRGB = (h: string): [number, number, number] => [
  Number.parseInt(h.slice(1, 3), 16),
  Number.parseInt(h.slice(3, 5), 16),
  Number.parseInt(h.slice(5, 7), 16),
];
export const abgr = (r: number, g: number, b: number) =>
  (0xff000000 | (b << 16) | (g << 8) | r) >>> 0;
/** 21 shades as [r, g, b] rows */
function ramp(anchors: Anchor[]) {
  const out = new Float32Array(21 * 3);
  for (let i = 0; i <= 20; i++) {
    let k = 0;
    while (k < anchors.length - 2 && i > anchors[k + 1][0]) k++;
    const [i0, c0] = anchors[k];
    const [i1, c1] = anchors[k + 1];
    const f = (i - i0) / (i1 - i0);
    const a = hexRGB(c0);
    const b = hexRGB(c1);
    for (let j = 0; j < 3; j++) out[i * 3 + j] = a[j] + (b[j] - a[j]) * f;
  }
  return out;
}
const PHASES4: Phase[] = ["dawn", "day", "dusk", "night"];
export const MAIN_R = Object.fromEntries(
  PHASES4.map((p) => [p, ramp(MAIN[p])]),
) as Record<Phase, Float32Array>;
export const STONE_R = Object.fromEntries(
  PHASES4.map((p) => [p, ramp(STONE[p])]),
) as Record<Phase, Float32Array>;
/** blend two ramps into packed pixels */
export function blendRamp(
  a: Float32Array,
  b: Float32Array,
  f: number,
  out: Uint32Array,
) {
  for (let i = 0; i <= 20; i++) {
    const k = i * 3;
    out[i] = abgr(
      Math.round(a[k] + (b[k] - a[k]) * f),
      Math.round(a[k + 1] + (b[k + 1] - a[k + 1]) * f),
      Math.round(a[k + 2] + (b[k + 2] - a[k + 2]) * f),
    );
  }
}

// ---- how bright each thing is at each time of day (levels on that hour's ramp) ----
export type Lv = {
  skyTop: number;
  skyLow: number;
  tower: number;
  house: number;
  tree: number;
  bank: number;
  steel: number;
  steelD: number;
  waterTop: number;
  waterLow: number;
  refl: number;
  ghat: number;
  cloud: number;
  sail: number;
  hull: number;
  sun: number;
  /** how the sky brightens towards the horizon: higher keeps a bright horizon low */
  curve: number;
};
export const LEVELS: Record<Phase, Lv> = {
  day: {
    curve: 1.3,
    skyTop: 11.2,
    skyLow: 15.4,
    tower: 12.6,
    house: 10.8,
    tree: 9.2,
    bank: 9.0,
    steel: 8.6,
    steelD: 7.6,
    waterTop: 13.4,
    waterLow: 10.2,
    refl: 2.0,
    ghat: 13.6,
    cloud: 4.0,
    sail: 19,
    hull: 2.5,
    sun: 20,
  },
  dawn: {
    curve: 1.6,
    skyTop: 9.5,
    skyLow: 16.2,
    tower: 11.6,
    house: 9.6,
    tree: 8.4,
    bank: 8.2,
    steel: 8.0,
    steelD: 7.0,
    waterTop: 14,
    waterLow: 9.6,
    refl: 2.2,
    ghat: 13.2,
    cloud: 3.6,
    sail: 18.5,
    hull: 2.2,
    sun: 20,
  },
  dusk: {
    curve: 2.4,
    skyTop: 4.2,
    skyLow: 16.6,
    tower: 6.4,
    house: 4.6,
    tree: 3.8,
    bank: 3.6,
    steel: 3.2,
    steelD: 2.4,
    waterTop: 13.5,
    waterLow: 5.2,
    refl: 3.0,
    ghat: 11.6,
    cloud: 5.5,
    sail: 15.5,
    hull: 1.5,
    sun: 19,
  },
  night: {
    curve: 2.8,
    skyTop: 1.4,
    skyLow: 10.6,
    tower: 3.2,
    house: 0.9,
    tree: 0.6,
    bank: 0.5,
    steel: 0.7,
    steelD: 0.3,
    waterTop: 7.2,
    waterLow: 3.0,
    refl: 3.2,
    ghat: 11.2,
    cloud: 1.2,
    sail: 13.5,
    hull: 0.3,
    sun: 19.5,
  },
};
/** how dark the sky behind the text is: light text above 0.5 */
export const DARKNESS: Record<Phase, number> = {
  day: 0,
  dawn: 0.1,
  dusk: 0.8,
  night: 1,
};
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (e0: number, e1: number, v: number) => {
  const t = clamp((v - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function rng(seed: number) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** smooth 1D value noise in [0, 1] */
export function noise1(seed: number) {
  const r = rng(seed);
  const pts = Array.from({ length: 512 }, () => r());
  return (x: number) => {
    const i = Math.floor(x);
    const f = x - i;
    const a = pts[((i % 512) + 512) % 512];
    const b = pts[(((i + 1) % 512) + 512) % 512];
    const u = f * f * (3 - 2 * f);
    return a + (b - a) * u;
  };
}

// what a cell holds
// ---- the light at time u (0 sunrise, 0.25 noon, 0.5 sunset, 0.75 midnight) ----
export function lightAt(u: number) {
  const s = Math.sin(2 * Math.PI * u);
  const rising = Math.cos(2 * Math.PI * u) > 0;
  let a: Phase = "day";
  let b: Phase = "day";
  let f = 0;
  if (s <= -0.28) a = b = "night";
  else if (s < 0.28) {
    if (rising) {
      if (s < 0) [a, b, f] = ["night", "dawn", (s + 0.28) / 0.28];
      else [a, b, f] = ["dawn", "day", s / 0.28];
    } else if (s >= 0) [a, b, f] = ["dusk", "day", s / 0.28];
    else [a, b, f] = ["night", "dusk", (s + 0.28) / 0.28];
  }
  const moon = u >= 0.5;
  const p = (moon ? u - 0.5 : u) / 0.5;
  return { s, a, b, f, moon, p, day: smooth(-0.22, 0.3, s) };
}

// ---- text over the sky: ink or white, by contrast against the sky actually behind the text ----
/** the sky's level at a fraction of the way down to the horizon, at time u (glows and clouds left out) */
function skyAt(u: number, frac: number) {
  const L = lightAt(u);
  const la = LEVELS[L.a];
  const lb = LEVELS[L.b];
  const top = lerp(la.skyTop, lb.skyTop, L.f);
  const low = lerp(la.skyLow, lb.skyLow, L.f);
  const curve = lerp(la.curve, lb.curve, L.f);
  const level = clamp(lerp(top, low, frac ** curve), 0, 20);
  const lo = Math.floor(level);
  const hi = Math.min(20, lo + 1);
  const t = level - lo;
  const A = MAIN_R[L.a];
  const B = MAIN_R[L.b];
  const ch = (i: number, j: number) =>
    lerp(A[i * 3 + j], B[i * 3 + j], L.f) * (1 - t) +
    lerp(A[hi * 3 + j], B[hi * 3 + j], L.f) * t;
  return [ch(lo, 0), ch(lo, 1), ch(lo, 2)];
}
const lin = (c: number) => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const luminance = ([r, g, b]: number[]) =>
  0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const INK_L = luminance([17, 17, 20]);
/** the rows the kicker, title and subtitle sit on, as fractions of the way down to the horizon */
const TEXT_ROWS = [0.32, 0.5, 0.68, 0.82];
/**
 * How much better white text reads than ink over the sky behind the text at time u: above 1 white wins. It compares
 * the worst row for each, so neither the title's top nor the subtitle's last line is left behind.
 */
export function lightTextRatio(u: number) {
  let white = Infinity;
  let ink = Infinity;
  for (const r of TEXT_ROWS) {
    const L = luminance(skyAt(u, r));
    white = Math.min(white, 1.05 / (L + 0.05));
    ink = Math.min(ink, (L + 0.05) / (INK_L + 0.05));
  }
  return white / ink;
}

/** the stretches of the loop where the hero text is white */
export const DARK_SPANS: [number, number][] = (() => {
  const out: [number, number][] = [];
  let from = -1;
  for (let i = 0; i <= 1000; i++) {
    const u = i / 1000;
    const dark = lightTextRatio(u) > 1;
    if (dark && from < 0) from = u;
    if ((!dark || i === 1000) && from >= 0) {
      out.push([from, u]);
      from = -1;
    }
  }
  return out;
})();

/**
 * Runs before first paint inside the hero: for a pinned moment (`?sky=night` or `?sky=0.75`), sets data-dark when that
 * moment wants white text, from the same table the canvas uses, so the text never flashes the wrong colour.
 */
export const PHASE_SCRIPT = `(function(){try{var q=new URLSearchParams(location.search).get("sky");if(!q)return;var P=${JSON.stringify(PINNED)},S=${JSON.stringify(DARK_SPANS.map(([a, b]) => [Math.round(a * 1000) / 1000, Math.round(b * 1000) / 1000]))};var u=q in P?P[q]:((Number(q)%1)+1)%1;if(isNaN(u))return;for(var i=0;i<S.length;i++)if(u>=S[i][0]&&u<=S[i][1]){document.currentScript.parentElement.dataset.dark="1";return}}catch(e){}})()`;
