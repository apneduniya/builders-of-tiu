// Draws one frame of the hero scene into a pixel buffer. Every cell gets a brightness level on the hour's ramp and is
// filled with a 1px ordered dither between the two nearest shades (how boat.dev draws its lake). No DOM and no canvas.
//
// Kept cheap in three ways, none of which changes a pixel (river-render.test.ts holds it to that):
// - only cells whose shade or dither really changed are written, and only the rows that hold one are handed back;
// - the shades of a level are looked up, and rebuilt only when the hour's colours move;
// - `upper: false` leaves the sky, the bank and the bridge as they were: they move by whole cells a few times a second,
//   so every other frame is enough for them. The river, which never rests, is drawn every time.
import { buildScene, type Geo, GHAT, SKY, WATER } from "./river-scene";
import {
  abgr,
  blendRamp,
  clamp,
  hexRGB,
  LEVELS,
  type Lv,
  lerp,
  lightAt,
  MAIN_R,
  STONE_R,
  smooth,
} from "./sky-model";
import type { Phase } from "./sky-phase";

const LAMP = abgr(...hexRGB("#ffd98a"));
const LAMP_REFL = abgr(...hexRGB("#a8874f"));

/** the 4 x 4 ordered dither: a pixel takes the lighter shade when its rank is under the cell's count (0 to 16) */
const RANK = Uint8Array.of(
  0,
  8,
  2,
  10,
  12,
  4,
  14,
  6,
  3,
  11,
  1,
  9,
  15,
  7,
  13,
  5,
);
/** darker patches on the moon, in cells from its centre */
const MARIA = [
  [-1, -1],
  [0, -1],
  [-2, 0],
  [-1, 0],
  [1, 1],
  [2, 1],
  [0, 2],
];

// a cell's look as one number: level * 17 + dither count, plus STONE for the ghat's own ramp, or one of the lamps
const LOOKS = 21 * 17;
const STONE = LOOKS;
const LOOK_LAMP = LOOKS * 2;
const LOOK_REFL = LOOKS * 2 + 1;
const NONE = 0xffff;

/** a packed colour mixed towards the page's white */
const toWhite = (c: number, k: number) => {
  const r = c & 255;
  const g = (c >>> 8) & 255;
  const b = (c >>> 16) & 255;
  return abgr(
    Math.round(r + (255 - r) * k),
    Math.round(g + (255 - g) * k),
    Math.round(b + (255 - b) * k),
  );
};

/** the 17 dither tiles of one level, from all of its own shade to nearly all of the next one */
function makeTiles(tiles: Uint32Array, look: number, lo: number, hi: number) {
  for (let count = 0; count < 17; count++)
    for (let n = 0; n < 16; n++)
      tiles[(look + count) * 16 + n] = RANK[n] < count ? hi : lo;
}

export type Moment = {
  /** where in the day, 0..1 (sky-phase.ts) */
  u: number;
  /** seconds the scene has been running */
  t: number;
  /** also redraw everything above the river; the first frame always does */
  upper?: boolean;
};
/** rows of pixels that changed, as [from, to) pairs */
export type Dirty = [number, number][];

export function createRenderer(geo: Geo, seed = 11) {
  const G = geo;
  const { W, H, P, hz, gt, ft, arc } = G;
  const S = buildScene(G, seed);
  const { kind, shade, tex, rows, edge } = S;
  const CW = W * P;
  const out = new Uint32Array(CW * H * P);

  const lum = new Float32Array(W * H);
  const lamp = new Uint16Array(W * H); // LOOK_LAMP or LOOK_REFL where a light sits, else 0
  const look = new Uint16Array(W * H).fill(NONE); // what each cell shows now
  const rampMain = new Uint32Array(21);
  const rampStone = new Uint32Array(21);
  const wasMain = new Uint32Array(21);
  const wasStone = new Uint32Array(21);
  const stale = new Uint8Array(LOOK_REFL + 1); // looks whose colours moved since the last frame
  const glow1 = new Float32Array(W);
  const glow2 = new Float32Array(W);
  const hazeX = new Float32Array(W);

  // most cells are plain: 4 x 4 pixels, no mist, no brick. For those each look is kept as a ready tile. (On phones a
  // cell is 3 x 3 and the dither falls differently on each, so they are drawn pixel by pixel.)
  const tiles = P === 4 ? new Uint32Array(LOOK_LAMP * 16) : null;
  const plain = new Uint8Array(W * H);

  // the mist never moves: how far each cell of the bottom has gone to the page's white
  const mist = new Float32Array(W * H);
  for (let x = 0; x < W && !G.ledge; x++)
    for (let y = Math.max(0, ft - 1); y < H; y++)
      mist[y * W + x] = smooth(ft - 1, edge[x], y) ** 1.2;

  // what the river mirrors: the bank and the bridge
  const land = new Uint8Array(W * hz);
  for (let i = 0; i < land.length; i++)
    land[i] = kind[i] !== SKY && kind[i] !== WATER ? 1 : 0;

  // the podium's cells, with their colour in each keyframe of light
  const PHASES: Phase[] = ["dawn", "day", "dusk", "night"];
  const brickOf = new Int32Array(W * H).fill(-1);
  const brickCells: number[] = [];
  for (let i = 0; i < W * H; i++)
    if (PHASES.some((p) => S.plinthLayers[p][i * 4 + 3] > 0)) {
      brickOf[i] = brickCells.length;
      brickCells.push(i);
    }
  for (let i = 0; i < W * H; i++)
    plain[i] = tiles && mist[i] === 0 && brickOf[i] < 0 ? 1 : 0;
  const brick = new Float32Array(brickCells.length * 4); // this hour's r, g, b (already weighted) and what shows through
  let brickKey = "";

  // boats' sails reach above the horizon: rows from here down are drawn every frame
  let split = hz;
  for (const b of S.boats)
    split = Math.min(split, b.y - Math.round(b.len * 0.7) - 2);
  split = clamp(split, 0, hz);

  function paintCell(i: number, x: number, y: number, k: number) {
    const m = mist[i];
    const b = brickOf[i];
    let lo: number;
    let hi: number;
    let count = 0;
    if (k >= LOOK_LAMP) lo = hi = k === LOOK_LAMP ? LAMP : LAMP_REFL;
    else {
      const R = k >= STONE ? rampStone : rampMain;
      const kk = k >= STONE ? k - STONE : k;
      const level = (kk / 17) | 0;
      count = kk - level * 17;
      lo = R[level];
      hi = count ? R[level + 1] : lo;
    }
    if (m > 0) {
      lo = toWhite(lo, m);
      hi = toWhite(hi, m);
    }
    if (b >= 0) {
      const j = b * 4;
      const through = brick[j + 3];
      if (through < 1) {
        const over = (c: number) =>
          abgr(
            Math.round(brick[j] + (c & 255) * through),
            Math.round(brick[j + 1] + ((c >>> 8) & 255) * through),
            Math.round(brick[j + 2] + ((c >>> 16) & 255) * through),
          );
        lo = over(lo);
        hi = over(hi);
      }
    }
    const px0 = x * P;
    const py0 = y * P;
    for (let sy = 0; sy < P; sy++) {
      const r = (py0 + sy) * CW + px0;
      const row = ((py0 + sy) & 3) << 2;
      for (let sx = 0; sx < P; sx++)
        out[r + sx] = RANK[row | ((px0 + sx) & 3)] < count ? hi : lo;
    }
  }

  let first = true;

  function frame({ u, t, upper = true }: Moment): Dirty {
    const Lt = lightAt(u);
    const d = Lt.day;
    const night = 1 - d;

    const la = LEVELS[Lt.a];
    const lb = LEVELS[Lt.b];
    const LV = {} as Lv;
    for (const k of Object.keys(la) as (keyof Lv)[])
      LV[k] = la[k] + (lb[k] - la[k]) * Lt.f;

    // the hour's colours; a level's looks go stale only if one of its two shades moved
    blendRamp(MAIN_R[Lt.a], MAIN_R[Lt.b], Lt.f, rampMain);
    blendRamp(STONE_R[Lt.a], STONE_R[Lt.b], Lt.f, rampStone);
    let moved = false;
    for (let l = 0; l < 21; l++) {
      const hi = Math.min(20, l + 1);
      const m =
        rampMain[l] !== wasMain[l] || rampMain[hi] !== wasMain[hi] ? 1 : 0;
      const s =
        rampStone[l] !== wasStone[l] || rampStone[hi] !== wasStone[hi] ? 1 : 0;
      if (m || s) moved = true;
      stale.fill(m, l * 17, l * 17 + 17);
      stale.fill(s, STONE + l * 17, STONE + l * 17 + 17);
      if (tiles && m) makeTiles(tiles, l * 17, rampMain[l], rampMain[hi]);
      if (tiles && s)
        makeTiles(tiles, STONE + l * 17, rampStone[l], rampStone[hi]);
    }
    wasMain.set(rampMain);
    wasStone.set(rampStone);
    // the podium's light: the hour's two keyframes of brick, one over the other
    const key = `${Lt.a}${Lt.b}${Lt.f}`;
    const relit = key !== brickKey;
    if (relit) {
      brickKey = key;
      const A = S.plinthLayers[Lt.a];
      const B = S.plinthLayers[Lt.b];
      for (let n = 0; n < brickCells.length; n++) {
        const i = brickCells[n] * 4;
        const aA = A[i + 3] / 255;
        const aB = Lt.f > 0 ? (B[i + 3] / 255) * Lt.f : 0;
        const j = n * 4;
        for (let c = 0; c < 3; c++)
          brick[j + c] = B[i + c] * aB + A[i + c] * aA * (1 - aB);
        brick[j + 3] = (1 - aA) * (1 - aB);
      }
    }

    // new light reaches the sky, the bank and the bricks too, even on a frame that would have left them alone
    const y0 = upper || first || moved || relit ? 0 : split;

    // where the light is
    const ox = W * (0.8 + 0.075 * Math.cos(Math.PI * Lt.p));
    const oy = hz - Math.sin(Math.PI * Lt.p) * arc * hz + 2;
    const el = Math.sin(Math.PI * Lt.p);
    // the disc: 4 cells across the radius on desktop, 3 on phones
    const sr = Math.max(3, Math.round(Math.min(hz * 0.032, 4)));
    // the glow on the horizon is strongest as the sun crosses it, at the point where it rises or sets
    const hx0 = Lt.moon ? W * (u < 0.75 ? 0.725 : 0.875) : ox;
    const haze = 1 - smooth(0.0, 0.42, Math.abs(Lt.s));

    // levels for this hour, by what is in the cell
    const lvl = [
      0, // sky (computed)
      LV.tower,
      LV.house,
      LV.tree,
      LV.bank,
      LV.steel,
      LV.steelD,
      0, // water (computed)
      LV.ghat,
    ];

    lamp.fill(0, y0 * W);

    // sky, with the glows: gaussians, so each splits into a row factor and a column factor
    const g1 = Lt.moon ? 1.6 * night : 4.5; // a tight bloom hugging the disc
    const g2 = Lt.moon ? 2.2 * night : 2.4 + 1.6 * (1 - el); // a wide soft one, larger as the sun gets low
    const r1 = sr * 1.7;
    const r2 = Lt.moon ? sr * 4.5 : sr * (5 + 3 * (1 - el));
    const glowCap = LV.sun - 1.5;
    for (let x = 0; x < W; x++) {
      const dx = x - ox;
      glow1[x] = Math.exp(-(dx * dx) / (r1 * r1));
      glow2[x] = Math.exp(-(dx * dx) / (r2 * r2));
      const hx = (x - hx0) / (W * 0.3);
      hazeX[x] = Math.exp(-hx * hx);
    }
    const landShade = lerp(0.6, 1, d);
    for (let y = y0; y < hz; y++) {
      const base = lerp(LV.skyTop, LV.skyLow, (y / hz) ** LV.curve);
      const dy = y - oy;
      const a1 = g1 * Math.exp(-(dy * dy) / (r1 * r1));
      const a2 = g2 * Math.exp(-(dy * dy) / (r2 * r2));
      const hy = (hz - y) / (hz * 0.2);
      const a3 = haze * 4.5 * Math.exp(-hy * hy);
      const row = y * W;
      for (let x = 0; x < W; x++) {
        if (land[row + x]) continue;
        let v =
          base + tex[row + x] + a1 * glow1[x] + a2 * glow2[x] + a3 * hazeX[x];
        // glows ease off under the sun's own level, so the sky never flattens to white: the disc stays brightest
        if (v > glowCap) v = glowCap + (v - glowCap) * 0.25;
        lum[row + x] = v;
      }
    }
    // stars
    if (night > 0.45)
      for (const s of S.stars) {
        if (s.y < y0) continue;
        const a = smooth(s.th, s.th + 0.12, night);
        if (a <= 0 || Math.sin(t * 1.1 + s.ph) < -0.6) continue;
        const i = s.y * W + s.x;
        lum[i] = Math.max(lum[i], (s.ph > 5 ? 17 : 11) + a * 3);
      }
    // the sun, or a full moon: a round disc with a brighter rim on its lit side and a few darker maria
    for (let y = -sr; y <= sr; y++)
      for (let x = -sr; x <= sr; x++) {
        if (x * x + y * y > sr * sr + 1) continue;
        const cx = Math.round(ox + x);
        const cy = Math.round(oy + y);
        if (cx < 0 || cy < y0 || cx >= W || cy >= hz) continue;
        let v = Lt.moon ? 18.6 : LV.sun;
        if (Lt.moon) {
          if (MARIA.some(([mx, my]) => mx === x && my === y)) v = 17.4;
          else if (x * x + y * y >= (sr - 1) * (sr - 1) && x + y < 0) v = 19.8;
        }
        lum[cy * W + cx] = v;
      }
    // clouds: long bands drifting left, a lit top stroke and a shaded underside
    const span = W + 80;
    for (const c of S.clouds) {
      const cx0 = Math.round(
        ((((c.x - t * c.speed) % span) + span) % span) - 60,
      );
      const boost = (c.boost / 3.8) * LV.cloud;
      for (let j = 0; j < c.strokes.length; j++) {
        const [off, len] = c.strokes[j];
        const y = c.y + j;
        if (y < y0 || y >= hz) continue;
        const under = j === c.strokes.length - 1;
        for (let k = 0; k < len; k++) {
          const x = cx0 + off + k;
          if (x < 0 || x >= W) continue;
          // tapered ends
          const end = Math.min(k, len - 1 - k);
          // where a stroke crosses the text or the header it fades almost away, easing over 3 cells, so it never
          // reads as a strikethrough
          const inText = Math.min(
            G.textW + 3 - x,
            G.textBottom + 3 - y,
            y - G.textTop + 3,
          );
          const inHead = G.top + 3 - y;
          const veil = 1 - 0.82 * clamp(Math.max(inText, inHead) / 3);
          const b =
            boost *
            (end < 2 ? 0.55 : 1) *
            (under ? 0.7 : j === 0 ? 1.15 : 1) *
            veil;
          lum[y * W + x] += b;
        }
      }
    }
    // the bank and the bridge, in front of the sky
    for (let i = y0 * W; i < hz * W; i++)
      if (land[i]) lum[i] = lvl[kind[i]] + shade[i] * landShade;

    // the river: a gradient of long drifting strokes, with the bank and bridge broken in it
    const ghatShade = lerp(0.7, 1, d);
    for (let y = hz; y < H; y++) {
      const ry = rows[y - hz];
      const { pts, len, amp } = ry;
      const depth = (y - hz) / Math.max(1, gt - hz);
      const base = lerp(LV.waterTop, LV.waterLow, clamp(depth) ** 0.8);
      const dx = Math.round(Math.sin(y * 0.9 + t * 1.7) * (0.6 + depth * 1.6));
      const sy = hz - 1 - Math.round((y - hz) * 1.1);
      const fade = 1 - clamp(depth);
      // the bank and bridge darken the water below them, fading with depth (smooth, no checkerboard)
      const refl = LV.refl * fade * fade * 1.1;
      const shift = t * ry.speed;
      const row = y * W;
      for (let x = 0; x < W; x++) {
        const i = row + x;
        if (kind[i] === GHAT) {
          lum[i] = lvl[GHAT] + shade[i] * ghatShade;
          continue;
        }
        // value noise along the row (noise1, in place)
        const at = (x + shift) / len;
        const n = Math.floor(at);
        const f = at - n;
        const p = pts[n & 511];
        const w = p + (pts[(n + 1) & 511] - p) * (f * f * (3 - 2 * f));
        let v = base + (w - 0.5) * amp * 1.6;
        if (sy >= 0) {
          const mx = x + dx;
          if (land[sy * W + (mx < 0 ? 0 : mx >= W ? W - 1 : mx)]) v -= refl;
        }
        // the sky's glow and the haze lie on the water too
        if (haze > 0) v += haze * 3 * hazeX[x] * fade;
        lum[i] = v;
      }
    }
    // the light's path on the water: brighter strokes under the sun or moon
    if (oy < hz) {
      const k = Lt.moon ? 4.2 * night : 3 + 4 * (1 - el);
      for (let y = hz + 1; y < (G.ledge ? ft : gt); y++) {
        const spread = 2 + (y - hz) * 0.6;
        const { pts, speed } = rows[y - hz];
        for (let x = Math.floor(ox - spread); x <= ox + spread; x++) {
          if (x < 0 || x >= W) continue;
          const i = y * W + x;
          if (kind[i] === GHAT) continue;
          const at = (x + t * speed * 1.5) / 5;
          const n = Math.floor(at);
          const f = at - n;
          const p = pts[n & 511];
          const w = p + (pts[(n + 1) & 511] - p) * (f * f * (3 - 2 * f));
          if (w > 0.5)
            lum[i] += k * (w - 0.5) * 2 * (1 - Math.abs(x - ox) / (spread + 1));
        }
      }
    }
    // waves lapping along the ghat
    for (let x = S.gx; x < W; x++) {
      const w = Math.sin(x * 0.31 + t * 1.4) + Math.sin(x * 0.11 - t * 0.8);
      if (w > 1.05) lum[(gt - 1) * W + x] += 3;
    }
    // and along the ledge, where the river reaches it
    for (let x = 0; G.ledge && x < W; x++) {
      const i = (ft - 1) * W + x;
      if (kind[i] === GHAT) continue;
      const w = Math.sin(x * 0.27 + t * 1.2) + Math.sin(x * 0.13 - t * 0.7);
      if (w > 1.05) lum[i] += 3;
    }
    // country boats: a dark hull, a light sail, a broken reflection
    const put = (px: number, py: number, v: number) => {
      if (px < 0 || py < 0 || px >= W || py >= H) return;
      if (kind[py * W + px] === GHAT) return;
      lum[py * W + px] = v;
    };
    for (const b of S.boats) {
      const s2 = b.xMax + 20 - b.len;
      const x = Math.round(((((b.x + t * b.speed) % s2) + s2) % s2) - 20);
      const y = b.y + (Math.sin(t * 1.1 + b.ph) > 0.35 ? 1 : 0);
      const dir = b.speed > 0 ? 1 : -1;
      const sailH = Math.round(b.len * 0.7);
      for (let k = 0; k < b.len; k++) {
        put(x + k, y, LV.hull);
        if (k > 0 && k < b.len - 1) put(x + k, y + 1, LV.hull - 0.6);
        // a bright wake along the waterline and the sail's faint reflection under it
        if (k > 0 && k < b.len - 1 && y + 2 < H)
          put(x + k, y + 2, lum[(y + 2) * W + x + k] + (k & 1 ? 2.4 : 1.4));
      }
      put(dir > 0 ? x + b.len : x - 1, y - 1, LV.hull);
      put(dir > 0 ? x - 1 : x + b.len, y - 1, LV.hull);
      const mast = x + Math.round(b.len * 0.5);
      for (let k = 0; k <= sailH; k++) put(mast, y - k - 1, LV.hull);
      for (let k = 0; k < sailH; k++) {
        const w = Math.max(1, Math.round((k + 1) * 0.55));
        for (let j = 0; j < w; j++)
          put(
            dir > 0 ? mast + 1 + j : mast - w + j,
            y - sailH + k,
            LV.sail - (j === w - 1 ? 1 : 0),
          );
      }
      for (let k = 1; k < Math.min(sailH, 4); k += 2) {
        const ry = y + 3 + k;
        const rx = dir > 0 ? mast + 1 : mast - 1;
        if (ry < H) put(rx, ry, lum[ry * W + rx] + 1.6);
      }
      if (night > 0.5) {
        // the lantern; a boat half off the edge must not hang it on the row above or below
        const lx = dir > 0 ? x + b.len - 1 : x;
        if (lx >= 0 && lx < W) lamp[(y - 1) * W + lx] = LOOK_LAMP;
      }
    }
    // birds by day
    if (d > 0.5)
      for (let k = 0; k < 2; k++) {
        const bx = Math.round(((t * (2.4 + k) + k * W * 0.45) % (W + 30)) - 15);
        const by = Math.round(
          Math.max(G.textBottom + 3, hz * (0.76 + k * 0.07)) +
            Math.sin(t * 0.7 + k) * 1.2,
        );
        const wing = by + (Math.floor(t * 3 + k) % 2 === 0 ? -1 : 0);
        for (let j = 0; j < 3; j++) {
          const px = bx + j;
          const py = j === 1 ? by : wing;
          if (px >= 0 && px < W && py >= y0 && py < hz) lum[py * W + px] = 2;
        }
      }
    // lights after dark, each at its own darkness, and their streaks in the river
    for (const l of S.lights) {
      if (night < l.th) continue;
      if (l.blink && Math.sin(t * 0.4 + l.x) > 0.7) continue;
      if (l.y >= y0 && l.x >= 0 && l.x < W && l.y >= 0)
        lamp[l.y * W + l.x] = LOOK_LAMP;
      // only lights near the water throw a streak into it: a short, unbroken line that wavers with the river
      if (hz - l.y > 6 || l.x & 1) continue;
      const my = hz + (hz - 1 - l.y);
      // the whole streak sways together, so it reads as one reflection, not a slash
      const lx = l.x + Math.round(Math.sin(l.x * 0.7 + t * 1.3) * 0.8);
      if (lx < 0 || lx >= W) continue;
      for (let k = 0; k < 3; k++) {
        const y = my + k;
        if (y <= hz || y >= gt) continue;
        const i = y * W + lx;
        if (kind[i] !== GHAT) lamp[i] = LOOK_REFL;
      }
    }

    // paint the cells that look different from the last frame, and remember which rows hold one
    const dirty: Dirty = [];
    let from = -1;
    let to = -1;
    for (let y = y0; y < H; y++) {
      const row = y * W;
      let hit = false;
      for (let x = 0; x < W; x++) {
        const i = row + x;
        let k: number;
        // lights drown in the mist
        if (lamp[i] && mist[i] <= 0.35) k = lamp[i];
        else {
          let v = lum[i];
          v = v < 0 ? 0 : v > 20 ? 20 : v;
          const lo = v | 0;
          // how many of the 16 thresholds, (n + 0.5) / 16, the fraction is above
          const q = (v - lo) * 16 - 0.5;
          const whole = q | 0;
          const count = q > 0 ? (q > whole ? whole + 1 : whole) : 0;
          k = lo * 17 + count + (kind[i] === GHAT ? STONE : 0);
        }
        if (k === look[i] && !stale[k] && !(relit && brickOf[i] >= 0)) continue;
        look[i] = k;
        hit = true;
        if (tiles && plain[i] && k < LOOK_LAMP) {
          let from = k * 16;
          let r = y * 4 * CW + x * 4;
          for (let sy = 0; sy < 4; sy++, r += CW, from += 4) {
            out[r] = tiles[from];
            out[r + 1] = tiles[from + 1];
            out[r + 2] = tiles[from + 2];
            out[r + 3] = tiles[from + 3];
          }
        } else paintCell(i, x, y, k);
      }
      if (hit) {
        // rows a short gap apart go up together: one larger upload beats many small ones
        if (from >= 0 && y - to > 8) {
          dirty.push([from * P, to * P]);
          from = -1;
        }
        if (from < 0) from = y;
        to = y + 1;
      }
    }
    if (from >= 0) dirty.push([from * P, to * P]);
    first = false;
    return dirty;
  }

  return { width: CW, height: H * P, out, frame };
}
export type Renderer = ReturnType<typeof createRenderer>;
