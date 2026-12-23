// What is in each cell of the hero scene, laid out once per size: the sky's texture, the far bank's towers, houses and
// trees, the cantilever bridge, the river's strokes, the ghat under the podium, clouds, stars, boats and the plinths'
// brick. No DOM: it runs in the worker, on the page as a fallback, and in tests.
import { drawPlinths, type Plinth } from "./podium-art";
import { hexRGB, ledge, noise1, rng } from "./sky-model";
import { PALETTES } from "./sky-palette";
import type { Phase } from "./sky-phase";

export const SKY = 0;
export const TOWER = 1; // far towers, faint
export const HOUSE = 2;
export const TREE = 3;
export const BANK = 4;
export const STEEL = 5;
export const STEEL_D = 6;
export const WATER = 7;
export const GHAT = 8;

/** noise1's 512 random points for a seed, so the river's hot loop can interpolate them in place */
function noisePoints(seed: number) {
  const r = rng(seed);
  const pts = new Float64Array(512);
  for (let i = 0; i < 512; i++) pts[i] = r();
  return pts;
}

/** everything the drawing needs to know about the page, measured by river-boot.ts; all of it in scene cells but P */
export type Geo = {
  W: number;
  H: number;
  P: number;
  hz: number;
  gt: number;
  ft: number;
  /** no steps and no mist into a white page: from `ft` (which is `gt`) down is the stone ledge on the footer's wall */
  ledge?: boolean;
  textW: number;
  /** the text block's top and bottom rows, in cells */
  textTop: number;
  textBottom: number;
  arc: number;
  plinths: Plinth[];
  top: number;
};
type Light = { x: number; y: number; th: number; blink: boolean };

// ---- layout: what is where, once per size ----
export function buildScene(g: Geo, seed: number) {
  const { W, H, hz, gt, ft } = g;
  const kind = new Uint8Array(W * H);
  const shade = new Float32Array(W * H); // a per-cell offset in levels: texture, shading, windows
  const set = (x: number, y: number, k: number, s = 0) => {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    kind[y * W + x] = k;
    shade[y * W + x] = s;
  };
  const rect = (
    x: number,
    y: number,
    w: number,
    h: number,
    k: number,
    s = 0,
  ) => {
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) set(x + i, y + j, k, s);
  };
  const line = (x0: number, y0: number, x1: number, y1: number, k: number) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++)
      set(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, k);
  };
  for (let y = hz; y < H; y++)
    for (let x = 0; x < W; x++) kind[y * W + x] = WATER;

  const r = rng(seed);
  const lights: Light[] = [];
  const lr = rng(seed + 51);
  const light = (x: number, y: number, th?: number) =>
    lights.push({ x, y, th: th ?? 0.35 + lr() * 1.1, blink: lr() < 0.08 });

  // the bridge's span decides where the bank's buildings stop
  const L = Math.max(90, W * 0.56);
  const bx0 = Math.round(W - L * 0.9);
  const bx1 = Math.round(bx0 + L);

  // far towers, faint
  let x = Math.floor(r() * 10);
  while (x < Math.min(W, bx0 + 20)) {
    const w = 3 + Math.floor(r() * 4);
    let h = 7 + Math.floor(r() * Math.min(14, hz * 0.18));
    // under the text column the skyline stays below the subtitle, so the text has calm sky behind it
    if (x < g.textW) h = Math.max(3, Math.min(h, hz - g.textBottom - 2));
    rect(x, hz - h, w, h, TOWER);
    for (let wy = hz - h + 2; wy < hz - 2; wy += 2)
      for (let wx = x + 1; wx < x + w - 1; wx += 2)
        if (r() < 0.08) light(wx, wy);
    x += w + 3 + Math.floor(r() * 16);
  }
  // a low line of far trees
  const n1 = noise1(seed + 3);
  for (let i = 0; i < W; i++) {
    const h = 1 + Math.round(n1(i / 6) * 3);
    for (let y = hz - h; y < hz; y++) set(i, y, TREE, 0.6);
  }
  // riverside houses: a shaded right side, a parapet, windows a shade lighter by day
  x = Math.floor(r() * 4);
  while (x < bx0 + 8) {
    const tall = r() < 0.25;
    const w = 5 + Math.floor(r() * 8);
    const h = tall ? 8 + Math.floor(r() * 5) : 4 + Math.floor(r() * 4);
    const tone = (r() - 0.5) * 0.8;
    rect(x, hz - h, w, h, HOUSE, tone);
    rect(x + w - 1, hz - h, 1, h, HOUSE, tone - 0.9);
    rect(x - (r() < 0.5 ? 0 : 1), hz - h - 1, w + 1, 1, HOUSE, tone - 0.6);
    for (let wy = hz - h + 2; wy < hz - 1; wy += 2)
      for (let wx = x + 1; wx < x + w - 1; wx += 2) {
        set(wx, wy, HOUSE, tone - 0.7);
        if (r() < 0.2) light(wx, wy);
      }
    x += w + 1 + Math.floor(r() * 5);
  }
  // tree clumps
  let tx = Math.floor(r() * 9);
  while (tx < W) {
    const cw = 3 + Math.floor(r() * 4);
    const ch = 2 + Math.floor(r() * 2);
    for (let j = 0; j < ch; j++) {
      const inset = j === 0 ? 1 : 0;
      rect(
        tx + inset,
        hz - ch - 1 + j,
        cw - inset * 2,
        1,
        TREE,
        j === 0 ? 0.5 : 0,
      );
    }
    tx += cw + 5 + Math.floor(r() * 16);
  }
  for (let i = 0; i < W; i++) set(i, hz - 1, BANK);

  // the bridge: a cantilever truss after Howrah Bridge
  const deck = hz - 4;
  const T = hz - Math.round(Math.min(hz * 0.32, W * 0.17, 34));
  const a = Math.round(bx0 + L * 0.24);
  const b = Math.round(bx0 + L * 0.76);
  const mid = T + (deck - T) * 0.5;
  const chord = (cx: number) => {
    if (cx <= a)
      return deck - (deck - T) * Math.max(0, (cx - bx0) / (a - bx0)) ** 1.25;
    if (cx >= b)
      return deck - (deck - T) * Math.max(0, (bx1 - cx) / (bx1 - b)) ** 1.25;
    const m = (cx - a) / (b - a);
    return T + (mid - T) * Math.sin(Math.PI * m) ** 0.7;
  };
  rect(bx0 - 4, deck, bx1 - bx0 + 8, 1, STEEL);
  rect(bx0 - 4, deck + 1, bx1 - bx0 + 8, 1, STEEL_D);
  let prev = Math.round(chord(bx0));
  for (let cx = bx0; cx <= bx1; cx++) {
    const y = Math.round(chord(cx));
    line(cx - 1, prev, cx, y, STEEL);
    prev = y;
  }
  for (let cx = bx0 + 6; cx < bx1; cx += 6) {
    const y = Math.round(chord(cx));
    if (deck - y < 3) continue;
    line(cx, y, cx, deck, STEEL_D);
    const xm = cx + 3;
    const ym = Math.round((chord(xm) + deck) / 2);
    if (xm < bx1 && deck - chord(xm) > 4) {
      line(cx, y + 1, xm, ym, STEEL);
      line(cx, deck - 1, xm, ym, STEEL);
      line(xm, ym, cx + 6, Math.round(chord(cx + 6)) + 1, STEEL);
      line(xm, ym, cx + 6, deck - 1, STEEL);
    }
  }
  for (let cx = bx0; cx <= bx1; cx++) {
    const y = Math.round(chord(cx) + (deck - chord(cx)) * 0.5);
    if (deck - chord(cx) > 6) set(cx, y, STEEL_D);
  }
  for (const t of [a, b]) {
    rect(t - 2, T - 1, 1, hz - T + 1, STEEL_D);
    rect(t + 2, T - 1, 1, hz - T + 1, STEEL_D);
    for (let y = T + 1; y + 4 <= deck; y += 4) {
      line(t - 2, y, t + 2, y + 4, STEEL);
      line(t + 2, y, t - 2, y + 4, STEEL);
    }
    rect(t - 3, T - 2, 7, 1, STEEL_D);
    rect(t - 3, deck + 2, 7, hz - deck - 2, STEEL_D);
    light(t, T - 3, 0.25);
  }
  const n = Math.ceil((bx1 - bx0) / 6);
  for (let i = 0, cx = bx0 + 3; cx < bx1; cx += 6, i++)
    light(cx, deck - 1, 0.32 + (i / n) * 0.2);
  for (let cx = bx0 + 6; cx < bx1; cx += 12)
    light(cx, Math.round(chord(cx)) - 1, 0.42 + ((cx - bx0) / L) * 0.2);

  // the ghat under the podium: stone steps, each reaching further into the river, so its end is a staircase
  const STEPS = 4;
  const sh = Math.max(2, Math.floor((ft - gt) / STEPS));
  const gx = g.ledge
    ? 0
    : g.plinths.length
      ? Math.max(0, Math.min(...g.plinths.map((p) => p.x)) - 12)
      : Math.round(W * 0.55);
  const hash = (hx: number, hy: number) => {
    const v = Math.sin(hx * 127.1 + hy * 311.7 + seed) * 43758.5453;
    return v - Math.floor(v);
  };
  for (let s = 0; s < STEPS && !g.ledge; s++) {
    const y0 = gt + s * sh;
    const y1 = y0 + sh;
    const xs = Math.max(0, gx - s * 4);
    for (let y = y0; y < y1; y++)
      for (let cx = xs; cx < W; cx++) {
        // each step: a lit tread, then a riser that darkens down its face, the darkest just above the next tread
        let v = -s * 0.45;
        const rr = y - y0;
        const rise = Math.min(sh, y1 - y0) - 2;
        if (rr === 0) v += 2.2;
        else if (rr === 1) v += 1.1;
        else v -= Math.min(1, (rr - 2) / Math.max(1, rise - 1)) * 1.6;
        const h = hash(cx, y);
        if (h < 0.06) v -= 0.6;
        else if (h > 0.96) v += 0.5;
        // the open end of each step: its face catches less light, and is wet where the river laps it
        if (xs > 0 && cx < xs + 2) v -= cx === xs ? 1.4 : 0.6;
        set(cx, y, GHAT, v);
      }
  }

  if (g.ledge)
    for (let y = ft; y < H; y++)
      for (let cx = 0; cx < W; cx++)
        set(cx, y, GHAT, ledge(cx, y - ft, hash(cx, y)));

  // where each plinth stands: a contact shadow along its foot and a short one cast to the right (light from top left)
  for (const p of g.plinths) {
    const foot = p.y + p.h;
    for (let cx = p.x - 1; cx < p.x + p.w + 4; cx++)
      for (let k = 0; k < 2; k++) {
        const y = foot + k;
        if (cx < 0 || cx >= W || y >= H || kind[y * W + cx] !== GHAT) continue;
        const cast = cx >= p.x + p.w ? 1 - (cx - p.x - p.w) / 4 : 1;
        shade[y * W + cx] -= (k === 0 ? 2.2 : 1.1) * cast;
      }
  }

  // sky texture: faint horizontal banding, as in a printed sky
  const tex = new Float32Array(W * H);
  const sn = noise1(seed + 91);
  for (let y = 0; y < hz; y++)
    for (let cx = 0; cx < W; cx++)
      tex[y * W + cx] = (sn(cx / 23 + y * 3.7) - 0.5) * 0.5;

  // the river: each row drifts at its own pace in long strokes
  const rows = Array.from({ length: H - hz }, (_, i) => {
    const rr = rng(seed * 7 + i);
    return {
      pts: noisePoints(seed + 200 + i),
      len: 8 + rr() * 22,
      speed: (0.4 + rr() * 1.2) * (rr() < 0.5 ? -1 : 1),
      amp: 0.6 + rr() * 0.8,
    };
  });

  // the mist at the bottom: a broad, uneven edge
  const edge = new Float32Array(W);
  const en = noise1(seed + 11);
  const en2 = noise1(seed + 12);
  for (let cx = 0; cx < W; cx++)
    edge[cx] = ft + (H - ft) * (0.55 + en(cx / 14) * 0.4) + en2(cx / 4) * 1.2;

  // clouds: long horizontal bands of a few strokes, near ones longer and brighter
  const cr = rng(seed + 21);
  const clouds = Array.from(
    { length: Math.max(4, Math.round(W / 45)) },
    (_, i) => {
      const far = i % 3 !== 0;
      const k = far ? 2 + Math.floor(cr() * 2) : 3 + Math.floor(cr() * 2);
      const base = (far ? 12 : 22) + cr() * (far ? 18 : 30);
      const strokes: [number, number][] = [];
      for (let j = 0; j < k; j++) {
        const mid = Math.abs(j - (k - 1) / 2) / k;
        strokes.push([
          Math.round((cr() - 0.5) * 8),
          Math.round(base * (1 - mid * 0.9)),
        ]);
      }
      return {
        x: cr() * (W + 80),
        y: Math.round((0.1 + cr() * 0.45) * hz),
        strokes,
        speed: far ? 0.7 : 1.4 + cr() * 0.5,
        boost: far ? 2.2 : 3.8,
      };
    },
  );

  const sr = rng(seed + 61);
  const stars: { x: number; y: number; th: number; ph: number }[] = [];
  for (let i = 0; i < Math.round((W * hz) / 330); i++) {
    const sx = Math.floor(sr() * W);
    const sy = Math.floor(sr() * hz * 0.72);
    const th = 0.45 + sr() * 0.5;
    const ph = sr() * 6.28;
    if (sx < g.textW && sy > hz * 0.18 && sr() < 0.85) continue;
    if (sy < g.top) continue;
    if (kind[sy * W + sx] === SKY) stars.push({ x: sx, y: sy, th, ph });
  }

  const br = rng(seed + 31);
  const nb = Math.max(2, Math.round(W / 90));
  // boats keep to open water: left of the ghat where it leaves room (desktop), or above the plinths where the
  // podium spans the width (phones), so no mast pokes out between the plinths
  const ghatX = g.plinths.length
    ? Math.max(0, Math.min(...g.plinths.map((p) => p.x)) - 12)
    : W;
  const wide = ghatX > W * 0.35;
  const plinthTop = g.plinths.length
    ? Math.min(...g.plinths.map((p) => p.y))
    : gt;
  const laneBottom = wide ? gt - 4 : Math.min(gt - 4, plinthTop - 3);
  const xMax = wide ? ghatX - 4 : W + 20;
  const boats = Array.from({ length: nb }, (_, i) => {
    const d = (i + 0.5 + br() * 0.4) / nb;
    return {
      x: br() * (xMax + 20),
      xMax,
      y: Math.round(hz + 3 + d * Math.max(2, laneBottom - hz - 3)),
      len: Math.round(7 + d * 9),
      speed: (0.6 + br() * 0.9) * (0.6 + d * 0.7) * (br() < 0.5 ? -1 : 1),
      ph: br() * 6.28,
    };
  });

  // the podium's brick, in each keyframe's light, on a clear layer over the scene: straight RGBA, one value per cell
  const plinthLayers = {} as Record<Phase, Uint8ClampedArray>;
  for (const ph of ["dawn", "day", "dusk", "night"] as Phase[]) {
    const px = new Uint8ClampedArray(W * H * 4);
    drawPlinths(
      {
        set: (sx, sy, c) => {
          if (sx < 0 || sy < 0 || sx >= W || sy >= H) return;
          const i = (sy * W + sx) * 4;
          const v = hexRGB(c);
          px[i] = v[0];
          px[i + 1] = v[1];
          px[i + 2] = v[2];
          px[i + 3] = 255;
        },
        get: (sx, sy) => {
          const i = (sy * W + sx) * 4;
          return [px[i], px[i + 1], px[i + 2], px[i + 3]];
        },
        dim: () => {},
        // the places' light after dark: brightens the brick (screen), and lies over clear space as a soft haze
        glow: (sx, sy, c, k) => {
          if (sx < 0 || sy < 0 || sx >= W || sy >= H || k <= 0) return;
          const i = (sy * W + sx) * 4;
          const a = px[i + 3] / 255;
          if (a === 1) {
            for (let j = 0; j < 3; j++)
              px[i + j] += ((255 - px[i + j]) * k * c[j]) / 255;
            return;
          }
          const out = k + a * (1 - k);
          for (let j = 0; j < 3; j++)
            px[i + j] = (c[j] * k + px[i + j] * a * (1 - k)) / out;
          px[i + 3] = out * 255;
        },
      },
      g.plinths,
      PALETTES[ph],
      ph,
    );
    plinthLayers[ph] = px;
  }

  return {
    kind,
    shade,
    lights,
    gx,
    sh,
    tex,
    rows,
    edge,
    clouds,
    stars,
    boats,
    plinthLayers,
  };
}
