// The run's backdrop: the hero's river seen from the ghat, in the hero's own light (the same ramps, levels and 1px dither,
// from river-sky.tsx). The hero recomputes every cell each frame; a game can't afford that, so each layer is painted once
// per time of day and then only slid along: sky, far bank with the bridge, river, ghat. Between two times of day the
// layers are crossfaded.
import {
  clamp,
  hexRGB,
  LEVELS,
  lerp,
  MAIN_R,
  noise1,
  rng,
  STONE_R,
  smooth,
} from "@/components/pixel/river-sky";
import type { Phase } from "@/components/pixel/sky-phase";
import type { Sprite } from "./run-art";

export type Geo = {
  W: number;
  H: number;
  /** CSS px per cell */
  P: number;
  /** horizon, ground line and the start of the dissolve at the foot, in cells from the top */
  hz: number;
  gy: number;
  ft: number;
  /** rows over which the top edge comes out of the page's white */
  mist: number;
};
export type Layers = {
  sky: HTMLCanvasElement;
  bank: HTMLCanvasElement;
  water: HTMLCanvasElement;
  ground: HTMLCanvasElement;
};

const TH = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(
  (v) => (v + 0.5) / 16,
);
const CLEAR = -1;
/** the far bank and the ghat repeat after this many cells */
const BANK_W = 520;
const GROUND_W = 480;
/** rows of the bank layer above the horizon */
const BANK_H = 46;

const canvas = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};

/** cells of brightness to a canvas: each cell dithered between the ramp's two nearest shades */
function paint(
  w: number,
  h: number,
  P: number,
  ramp: Float32Array,
  level: (x: number, y: number) => number,
) {
  const c = canvas(w * P, h * P);
  const img = new ImageData(w * P, h * P);
  const px = img.data;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const raw = level(x, y);
      if (raw === CLEAR) continue;
      const v = clamp(raw, 0, 20);
      const lo = Math.floor(v);
      const f = v - lo;
      for (let j = 0; j < P; j++)
        for (let i = 0; i < P; i++) {
          const X = x * P + i;
          const Y = y * P + j;
          const k = Math.min(
            20,
            f > TH[((Y & 3) << 2) | (X & 3)] ? lo + 1 : lo,
          );
          const o = (Y * w * P + X) * 4;
          px[o] = ramp[k * 3];
          px[o + 1] = ramp[k * 3 + 1];
          px[o + 2] = ramp[k * 3 + 2];
          px[o + 3] = 255;
        }
    }
  c.getContext("2d")?.putImageData(img, 0, 0);
  return c;
}

/** white at a varying strength, dithered: mist, clouds and glows, the same at every hour */
export function veil(
  w: number,
  h: number,
  P: number,
  strength: (x: number, y: number) => number,
  rgb: [number, number, number] = [255, 255, 255],
) {
  const c = canvas(w * P, h * P);
  const img = new ImageData(w * P, h * P);
  const px = img.data;
  const N = 14;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const v = clamp(strength(x, y)) * N;
      if (v <= 0) continue;
      const lo = Math.floor(v);
      for (let j = 0; j < P; j++)
        for (let i = 0; i < P; i++) {
          const X = x * P + i;
          const Y = y * P + j;
          const k = v - lo > TH[((Y & 3) << 2) | (X & 3)] ? lo + 1 : lo;
          const o = (Y * w * P + X) * 4;
          px[o] = rgb[0];
          px[o + 1] = rgb[1];
          px[o + 2] = rgb[2];
          px[o + 3] = Math.min(255, (k / N) * 255);
        }
    }
  c.getContext("2d")?.putImageData(img, 0, 0);
  return c;
}

/** a sprite at the scene's scale, optionally pulled towards the hour's colour */
export function bake(
  s: Sprite,
  P: number,
  tint?: { rgb: string; k: number },
): HTMLCanvasElement {
  const w = Math.max(...s.rows.map((r) => r.length));
  const c = canvas(w * P, s.rows.length * P);
  const ctx = c.getContext("2d");
  if (!ctx) return c;
  const t = tint ? hexRGB(tint.rgb) : null;
  const col: Record<string, string> = {};
  for (const [k, hex] of Object.entries(s.pal)) {
    const v = hexRGB(hex);
    col[k] = t
      ? `rgb(${v.map((n, i) => Math.round(lerp(n, (n * t[i]) / 255, tint?.k ?? 0))).join(" ")})`
      : hex;
  }
  s.rows.forEach((r, y) => {
    for (let x = 0; x < r.length; x++) {
      if (r[x] === ".") continue;
      ctx.fillStyle = col[r[x]];
      ctx.fillRect(x * P, y * P, P, P);
    }
  });
  return c;
}

// ---- what stands on the far bank: the same kinds of thing as in the hero ----
type BankKey = "tower" | "house" | "tree" | "bank" | "steel" | "steelD";
function bank(seed: number) {
  const W = BANK_W;
  const H = BANK_H;
  const kind: (BankKey | null)[] = new Array(W * H).fill(null);
  const shade = new Float32Array(W * H);
  const lights: [number, number][] = [];
  const r = rng(seed);
  const set = (x: number, y: number, k: BankKey, s = 0) => {
    x = ((Math.round(x) % W) + W) % W; // wraps, so the bank has no seam
    y = Math.round(y);
    if (y < 0 || y >= H) return;
    kind[y * W + x] = k;
    shade[y * W + x] = s;
  };
  const rect = (
    x: number,
    y: number,
    w: number,
    h: number,
    k: BankKey,
    s = 0,
  ) => {
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) set(x + i, y + j, k, s);
  };
  const seg = (x0: number, y0: number, x1: number, y1: number, k: BankKey) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++)
      set(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, k);
  };
  for (let x = 4; x < W - 8; ) {
    const w = 3 + Math.floor(r() * 4);
    const h = 8 + Math.floor(r() * 13);
    rect(x, H - h, w, h, "tower");
    if (r() < 0.6) lights.push([x + 1, H - h + 2 + Math.floor(r() * 4)]);
    x += w + 4 + Math.floor(r() * 18);
  }
  const n1 = noise1(seed + 3);
  for (let i = 0; i < W; i++)
    rect(i, H - 1 - Math.round(n1(i / 6) * 3), 1, 4, "tree", 0.6);
  for (let x = 0; x < W - 12; ) {
    const tall = r() < 0.25;
    const w = 5 + Math.floor(r() * 8);
    const h = tall ? 8 + Math.floor(r() * 5) : 4 + Math.floor(r() * 4);
    const tone = (r() - 0.5) * 0.8;
    rect(x, H - h, w, h, "house", tone);
    rect(x + w - 1, H - h, 1, h, "house", tone - 0.9);
    rect(x, H - h - 1, w + 1, 1, "house", tone - 0.6);
    for (let wy = H - h + 2; wy < H - 1; wy += 2)
      for (let wx = x + 1; wx < x + w - 1; wx += 2) {
        set(wx, wy, "house", tone - 0.7);
        if (r() < 0.22) lights.push([wx, wy]);
      }
    x += w + 1 + Math.floor(r() * 5);
  }
  // the cantilever bridge, once in every turn of the bank
  const L = 190;
  const bx = 250;
  const deck = H - 4;
  const T = 13;
  const a = bx + Math.round(L * 0.24);
  const b = bx + Math.round(L * 0.76);
  const mid = T + (deck - T) * 0.5;
  const chord = (x: number) => {
    if (x <= a)
      return deck - (deck - T) * Math.max(0, (x - bx) / (a - bx)) ** 1.25;
    if (x >= b)
      return (
        deck - (deck - T) * Math.max(0, (bx + L - x) / (bx + L - b)) ** 1.25
      );
    return T + (mid - T) * Math.sin((Math.PI * (x - a)) / (b - a)) ** 0.7;
  };
  rect(bx - 4, deck, L + 8, 1, "steel");
  rect(bx - 4, deck + 1, L + 8, 1, "steelD");
  for (let x = bx + 1; x <= bx + L; x++)
    seg(x - 1, Math.round(chord(x - 1)), x, Math.round(chord(x)), "steel");
  for (let x = bx + 6; x < bx + L; x += 6) {
    const y = Math.round(chord(x));
    if (deck - y < 3) continue;
    seg(x, y, x, deck, "steelD");
    const xm = x + 3;
    const ym = Math.round((chord(xm) + deck) / 2);
    if (deck - chord(xm) > 4) {
      seg(x, y + 1, xm, ym, "steel");
      seg(x, deck - 1, xm, ym, "steel");
      seg(xm, ym, x + 6, Math.round(chord(x + 6)) + 1, "steel");
      seg(xm, ym, x + 6, deck - 1, "steel");
    }
    lights.push([x, y - 1], [x + 3, deck - 1]);
  }
  for (const t of [a, b]) {
    rect(t - 2, T - 1, 1, H - T + 1, "steelD");
    rect(t + 2, T - 1, 1, H - T + 1, "steelD");
    for (let y = T + 1; y + 4 <= deck; y += 4) {
      seg(t - 2, y, t + 2, y + 4, "steel");
      seg(t + 2, y, t - 2, y + 4, "steel");
    }
    rect(t - 3, T - 2, 7, 1, "steelD");
    rect(t - 3, deck + 2, 7, 2, "steelD");
  }
  rect(0, H - 1, W, 1, "bank");
  return { kind, shade, lights };
}

export function buildScene(g: Geo, seed = 7) {
  const { W, H, P, hz, gy, ft, mist } = g;
  const far = bank(seed);
  const made = new Map<Phase, Layers>();
  const skyN = noise1(seed + 91);
  const depth = gy - hz;
  const strokes = Array.from({ length: depth }, (_, i) => {
    const r = rng(seed * 7 + i);
    return {
      n: noise1(seed + 200 + i),
      len: 8 + r() * 22,
      amp: 0.6 + r() * 0.8,
    };
  });
  /** the river repeats every BANK_W cells too: fade one end of each stroke pattern into the other */
  const stroke = (i: number, x: number) => {
    const s = strokes[i];
    const k = smooth(BANK_W - 30, BANK_W, x);
    return (
      lerp(s.n(x / s.len), s.n((x - BANK_W) / s.len + 300), k) * (k < 1 ? 1 : 1)
    );
  };
  const cellHash = (x: number, y: number) => {
    const v = Math.sin(x * 127.1 + y * 311.7 + seed) * 43758.5453;
    return v - Math.floor(v);
  };

  /** the four layers in one hour's light; painted the first time that hour is needed */
  const layers = (ph: Phase): Layers => {
    const had = made.get(ph);
    if (had) return had;
    const lv = LEVELS[ph];
    const main = MAIN_R[ph];
    const day = ph === "day" || ph === "dawn" ? 1 : 0.65;
    const l: Layers = {
      sky: paint(
        W,
        hz,
        P,
        main,
        (x, y) =>
          lerp(lv.skyTop, lv.skyLow, (y / hz) ** lv.curve) +
          (skyN(x / 23 + y * 3.7) - 0.5) * 0.5,
      ),
      bank: paint(BANK_W, BANK_H, P, main, (x, y) => {
        const k = far.kind[y * BANK_W + x];
        return k ? Math.max(0, lv[k] + far.shade[y * BANK_W + x] * day) : CLEAR;
      }),
      water: paint(BANK_W, depth, P, main, (x, y) => {
        const d = y / depth;
        return (
          lerp(lv.waterTop, lv.waterLow, d ** 0.8) +
          (stroke(y, x) - 0.5) * strokes[y].amp * 1.6
        );
      }),
      // the ghat's top step: a lit edge, long slabs with open joints, then the riser going down into the mist
      ground: paint(GROUND_W, H - gy, P, STONE_R[ph], (x, y) => {
        let v = 0;
        if (y === 0) v = 2.4;
        else if (y === 1) v = 1.3;
        else if (y < 7) {
          v = 0.2;
          if ((x + (y < 4 ? 0 : 20)) % 40 === 0) v = -1.5;
          if (y === 4) v = -0.5;
        } else if (y === 7) v = -3.4;
        else if (y === 8) v = -2.4;
        else v = -1.4 - Math.min(1.2, (y - 9) * 0.12);
        const h = cellHash(x, y);
        if (h < 0.06) v -= 0.6;
        else if (h > 0.96) v += 0.5;
        return lv.ghat + v * lerp(0.7, 1, day);
      }),
    };
    made.set(ph, l);
    return l;
  };

  // the page's white above and below, along broad uneven edges like the hero's foot
  const e1 = noise1(seed + 11);
  const e2 = noise1(seed + 12);
  const topMist = veil(W, mist + 4, P, (x, y) => {
    const e = mist * (0.5 + e1(x / 14) * 0.4) + e2(x / 4) * 1.2;
    return 1 - smooth(0.5, e + 2, y) ** 0.8;
  });
  const footMist = veil(W, H - ft, P, (x, y) => {
    const e = (H - ft) * (0.55 + e1(x / 14 + 60) * 0.4) + e2(x / 4 + 60) * 1.2;
    return smooth(-1, e, y) ** 1.2;
  });

  const cr = rng(seed + 21);
  const clouds = Array.from(
    { length: Math.max(4, Math.round(W / 42)) },
    (_, i) => {
      const near = i % 3 === 0;
      const n = near ? 3 + Math.floor(cr() * 2) : 2;
      const len = (near ? 24 : 13) + Math.floor(cr() * (near ? 26 : 14));
      const off = Array.from({ length: n }, () => Math.round(cr() * 7));
      const w = len + 8;
      return {
        img: veil(w, n, P, (x, y) => {
          const a = off[y];
          const span = Math.round(
            len * (1 - (Math.abs(y - (n - 1) / 2) / n) * 0.9),
          );
          const k = x - a;
          if (k < 0 || k >= span) return 0;
          return (
            (near ? 0.62 : 0.34) *
            (Math.min(k, span - 1 - k) < 2 ? 0.55 : 1) *
            (y === n - 1 ? 0.7 : 1)
          );
        }),
        w,
        x: cr() * (W + 80),
        y: Math.round(mist + cr() * (hz * 0.66 - mist)),
        /** share of the cat's speed, and its own drift in cells a second */
        follow: near ? 0.035 : 0.018,
        drift: near ? 1.3 : 0.7,
      };
    },
  );

  const sr = rng(seed + 61);
  const stars = Array.from({ length: Math.round((W * hz) / 340) }, () => ({
    x: Math.floor(sr() * W),
    y: Math.floor(mist + sr() * (hz * 0.72 - mist)),
    th: 0.4 + sr() * 0.5,
    big: sr() < 0.2,
  }));

  const R = 26;
  const orb = (moon: boolean) =>
    veil(
      R * 2 + 1,
      R * 2 + 1,
      P,
      (x, y) => {
        const d2 = (x - R) ** 2 + (y - R) ** 2;
        if (d2 <= 17) return 1;
        const wide = moon ? 0.16 : 0.34;
        return 0.5 * Math.exp(-d2 / 46) + wide * Math.exp(-d2 / 190) - 0.015;
      },
      moon ? [240, 236, 248] : [255, 253, 244],
    );
  return {
    layers,
    lights: far.lights,
    topMist,
    footMist,
    clouds,
    stars,
    sun: orb(false),
    moon: orb(true),
    R,
    BANK_W,
    BANK_H,
    GROUND_W,
  };
}
export type Scene = ReturnType<typeof buildScene>;
