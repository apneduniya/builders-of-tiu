"use client";

// The board's hero scene: the Hooghly at Kolkata in pixels, full width behind the header and the hero, after boat.dev.
// Drawn at low resolution (one scene pixel = P CSS pixels) and scaled up with pixelated rendering, so every edge sits on a
// whole cell.
//
// A day turns in a loop (sky-phase.ts): the sun rises at the right, arcs up and sets behind the bridge, the moon follows.
// The whole scene relights as it goes. Four keyframe paintings (dawn, day, dusk, night) of the static parts (sky, the far
// bank, the bridge, the water, the reflections, the ghat) are built once per size and crossfaded by the sun's height.
// Everything that follows the light is drawn per frame: the sun or moon on its arc with its halo, a haze along the horizon
// when it is low, its path on the water, stars fading in, windows lighting one by one, the bridge's lamps coming on in a
// cascade, every light stretching into the river; and the ambient motion: clouds in two layers, birds, glints, boats.
// About 20 frames a second on its own layer; it pauses off screen and in a hidden tab, and under reduced motion one still
// daytime frame is drawn. The host gets data-dark once night falls, so text and header switch to light.
import { useEffect, useRef } from "react";
import { drawPlinths, type Plinth } from "./podium-art";
import { PALETTES, type Pal } from "./sky-palette";
import { CYCLE, type Phase, pinnedMoment, START } from "./sky-phase";

type RGB = [number, number, number];
const rgb = (h: string): RGB => [
  Number.parseInt(h.slice(1, 3), 16),
  Number.parseInt(h.slice(3, 5), 16),
  Number.parseInt(h.slice(5, 7), 16),
];
const mix = (a: string, b: string, f: number) => {
  const x = rgb(a);
  const y = rgb(b);
  return `rgb(${Math.round(x[0] + (y[0] - x[0]) * f)},${Math.round(x[1] + (y[1] - x[1]) * f)},${Math.round(x[2] + (y[2] - x[2]) * f)})`;
};
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (e0: number, e1: number, v: number) => {
  const t = clamp((v - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

const LAMP = "#ffd27a";
const LAMP_REFL = "#e8b25a";
const RED = "#ff6b5e";

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(
  (v) => (v + 0.5) / 16,
);
const bayer = (x: number, y: number) => BAYER[(y & 3) * 4 + (x & 3)];

function rng(seed: number) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** smooth 1D value noise in [0, 1] */
function noise1(seed: number) {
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

const K_SKY = 0;
const K_BANK = 1;
const K_BRIDGE = 2;

/** A pixel buffer with a "kind" per pixel, so reflections know what they mirror and stars know where the sky is. */
class Raster {
  data: ImageData;
  px: Uint8ClampedArray;
  kind: Uint8Array;
  constructor(
    public w: number,
    public h: number,
  ) {
    this.data = new ImageData(w, h);
    this.px = this.data.data;
    this.kind = new Uint8Array(w * h);
  }
  set(x: number, y: number, c: string | RGB, kind = K_BANK) {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const v = typeof c === "string" ? rgb(c) : c;
    const i = y * this.w + x;
    this.px[i * 4] = v[0];
    this.px[i * 4 + 1] = v[1];
    this.px[i * 4 + 2] = v[2];
    this.px[i * 4 + 3] = 255;
    this.kind[i] = kind;
  }
  rect(x: number, y: number, w: number, h: number, c: string, kind = K_BANK) {
    const v = rgb(c);
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) this.set(x + i, y + j, v, kind);
  }
  line(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    c: string,
    kind: number,
  ) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    const v = rgb(c);
    for (let i = 0; i <= n; i++)
      this.set(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, v, kind);
  }
  /** vertical ramp through colours, Bayer-dithered between steps */
  ramp(y0: number, y1: number, hexes: string[], kind = K_SKY) {
    const cols = hexes.map(rgb);
    const n = cols.length - 1;
    for (let y = y0; y < y1; y++) {
      const t = ((y - y0) / Math.max(1, y1 - y0 - 1)) * n;
      const i = Math.min(n - 1, Math.floor(t));
      const f = t - i;
      for (let x = 0; x < this.w; x++)
        this.set(x, y, f > bayer(x, y) ? cols[i + 1] : cols[i], kind);
    }
  }
  kindAt(x: number, y: number) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return -1;
    return this.kind[y * this.w + x];
  }
  clearAll() {
    this.px.fill(0);
  }
  canvas() {
    const c = document.createElement("canvas");
    c.width = this.w;
    c.height = this.h;
    c.getContext("2d")?.putImageData(this.data, 0, 0);
    return c;
  }
}

type Geo = {
  W: number;
  H: number;
  hz: number;
  gt: number;
  ft: number;
  textW: number;
  arc: number;
  plinths: Plinth[];
  /** first row below the header */
  top: number;
};
/** a light that switches on as night falls (th: how dark it has to be) */
type Light = { x: number; y: number; th: number; phase: number; red?: boolean };
type Star = { x: number; y: number; th: number; phase: number; c: string };
type Streak = { x: number; y: number; len: number; phase: number; hi: boolean };
type CloudMeta = { x: number; y: number; speed: number };
type Boat = {
  x: number;
  y: number;
  len: number;
  speed: number;
  sail: number;
  phase: number;
};

// ---- the far bank: towers behind, then houses, a domed building and a temple, then trees ----
// Geometry never depends on the palette: every keyframe draws the same bank, so crossfades line up.
function drawBank(
  bg: Raster,
  g: Geo,
  pal: Pal,
  r: () => number,
  seed: number,
  bridgeX: number,
) {
  const { W, hz } = g;
  const lights: Light[] = [];
  const win = (x: number, y: number, keep: boolean) => {
    bg.set(x, y, pal.window, K_BANK);
    if (keep) lights.push({ x, y, th: 0, phase: 0 });
  };
  // far modern towers, in the sky's colour
  let x = Math.floor(r() * 10);
  while (x < Math.min(W, bridgeX + 20)) {
    const w = 3 + Math.floor(r() * 4);
    const h = 7 + Math.floor(r() * Math.min(14, hz * 0.18));
    bg.rect(x, hz - h, w, h, pal.tower);
    r(); // (was an antenna: a 1-cell stick read as a glitch)
    for (let wy = hz - h + 2; wy < hz - 2; wy += 2)
      for (let wx = x + 1; wx < x + w - 1; wx += 2)
        if (r() < 0.08) {
          bg.set(wx, wy, pal.tower);
          lights.push({ x: wx, y: wy, th: 0, phase: 0 });
        }
    x += w + 3 + Math.floor(r() * 16);
  }
  // a low line of far trees along the whole bank
  const n1 = noise1(seed + 3);
  for (let i = 0; i < W; i++) {
    const h = 1 + Math.round(n1(i / 6) * 3);
    for (let y = hz - h; y < hz; y++) bg.set(i, y, pal.bankFar);
  }
  // riverside buildings
  x = Math.floor(r() * 4);
  while (x < bridgeX + 8) {
    const tall = r() < 0.25;
    const w = 5 + Math.floor(r() * 8);
    const h = tall ? 8 + Math.floor(r() * 5) : 4 + Math.floor(r() * 4);
    const c = pal.house[Math.floor(r() * pal.house.length)];
    bg.rect(x, hz - h, w, h, c);
    bg.rect(x + w - 1, hz - h, 1, h, pal.houseSide);
    bg.rect(x - (r() < 0.5 ? 0 : 1), hz - h - 1, w + 1, 1, pal.houseSide); // parapet
    if (r() < 0.2) bg.rect(x + 1, hz - h - 3, 2, 2, pal.houseSide); // a water tank
    for (let wy = hz - h + 2; wy < hz - 1; wy += 2)
      for (let wx = x + 1; wx < x + w - 1; wx += 2) win(wx, wy, r() < 0.2);
    x += w + 1 + Math.floor(r() * 5);
  }
  // tree clumps in front of the houses: rounded crowns
  let tx = Math.floor(r() * 9);
  while (tx < W) {
    const cw = 3 + Math.floor(r() * 4);
    const ch = 2 + Math.floor(r() * 2);
    for (let j = 0; j < ch; j++) {
      const inset = j === 0 ? 1 : 0;
      bg.rect(tx + inset, hz - ch - 1 + j, cw - inset * 2, 1, pal.tree);
    }
    bg.rect(tx + (cw >> 1), hz - 1, 1, 1, pal.tree);
    tx += cw + 5 + Math.floor(r() * 16);
  }
  for (let i = 0; i < W; i++) bg.set(i, hz - 1, pal.bank);
  return lights;
}

// ---- the bridge: a cantilever truss after Howrah Bridge ----
function bridgeSpan(W: number) {
  const L = Math.max(90, W * 0.56);
  const bx0 = Math.round(W - L * 0.9);
  return { L, bx0, bx1: Math.round(bx0 + L) };
}
function drawBridge(bg: Raster, g: Geo, pal: Pal) {
  const { W, hz } = g;
  const lights: Light[] = [];
  const { L, bx0, bx1 } = bridgeSpan(W);
  const deck = hz - 4;
  const T = hz - Math.round(Math.min(hz * 0.32, W * 0.17, 34));
  const a = Math.round(bx0 + L * 0.24);
  const b = Math.round(bx0 + L * 0.76);
  const mid = T + (deck - T) * 0.5;
  const chord = (x: number) => {
    if (x <= a)
      return deck - (deck - T) * Math.max(0, (x - bx0) / (a - bx0)) ** 1.25;
    if (x >= b)
      return deck - (deck - T) * Math.max(0, (bx1 - x) / (bx1 - b)) ** 1.25;
    const m = (x - a) / (b - a);
    return T + (mid - T) * Math.sin(Math.PI * m) ** 0.7;
  };
  bg.rect(bx0 - 4, deck, bx1 - bx0 + 8, 1, pal.steel, K_BRIDGE);
  bg.rect(bx0 - 4, deck + 1, bx1 - bx0 + 8, 1, pal.steelD, K_BRIDGE);
  let prev = Math.round(chord(bx0));
  for (let x = bx0; x <= bx1; x++) {
    const y = Math.round(chord(x));
    bg.line(x - 1, prev, x, y, pal.steel, K_BRIDGE);
    prev = y;
  }
  // panels 6 cells wide: a vertical at each end and a K of two diagonals meeting at mid-height
  for (let x = bx0 + 6; x < bx1; x += 6) {
    const y = Math.round(chord(x));
    if (deck - y < 3) continue;
    bg.line(x, y, x, deck, pal.steelD, K_BRIDGE);
    const xm = x + 3;
    const ym = Math.round((chord(xm) + deck) / 2);
    if (xm < bx1 && deck - chord(xm) > 4) {
      bg.line(x, y + 1, xm, ym, pal.steel, K_BRIDGE);
      bg.line(x, deck - 1, xm, ym, pal.steel, K_BRIDGE);
      bg.line(xm, ym, x + 6, Math.round(chord(x + 6)) + 1, pal.steel, K_BRIDGE);
      bg.line(xm, ym, x + 6, deck - 1, pal.steel, K_BRIDGE);
    }
  }
  for (let x = bx0; x <= bx1; x++) {
    const y = Math.round(chord(x) + (deck - chord(x)) * 0.5);
    if (deck - chord(x) > 6) bg.set(x, y, pal.steelD, K_BRIDGE);
  }
  for (const tx of [a, b]) {
    bg.rect(tx - 2, T - 1, 1, hz - T + 1, pal.steelD, K_BRIDGE);
    bg.rect(tx + 2, T - 1, 1, hz - T + 1, pal.steelD, K_BRIDGE);
    for (let y = T + 1; y + 4 <= deck; y += 4) {
      bg.line(tx - 2, y, tx + 2, y + 4, pal.steel, K_BRIDGE);
      bg.line(tx + 2, y, tx - 2, y + 4, pal.steel, K_BRIDGE);
    }
    bg.rect(tx - 3, T - 2, 7, 1, pal.steelD, K_BRIDGE);
    bg.rect(tx - 3, deck + 2, 7, hz - deck - 2, pal.steelD, K_BRIDGE);
    lights.push({ x: tx, y: T - 3, th: 0.25, phase: 0, red: true });
  }
  // lamps along the deck and the top chord come on in a cascade from the near bank
  const n = Math.ceil((bx1 - bx0) / 6);
  for (let i = 0, x = bx0 + 3; x < bx1; x += 6, i++)
    lights.push({ x, y: deck - 1, th: 0.32 + (i / n) * 0.2, phase: x * 0.37 });
  for (let x = bx0 + 6; x < bx1; x += 12)
    lights.push({
      x,
      y: Math.round(chord(x)) - 1,
      th: 0.42 + ((x - bx0) / L) * 0.2,
      phase: x * 0.21,
    });
  return lights;
}

// ---- clouds: puffy three-tone cumulus, small and faint far away ----
function cumulus(pal: Pal, r: () => number, scale: number) {
  const k = 3 + Math.floor(r() * 3);
  const circles: [number, number, number][] = [];
  let cx = 0;
  for (let i = 0; i < k; i++) {
    const mid = Math.abs(i - (k - 1) / 2) / k;
    const rad = Math.max(
      2,
      Math.round((3 + r() * 3) * scale * (1 - mid * 0.6)),
    );
    cx += i === 0 ? rad : Math.round(rad * (0.9 + r() * 0.4));
    circles.push([cx, -Math.round(rad * (0.3 + r() * 0.3)), rad]);
  }
  const maxR = Math.max(...circles.map((c) => c[2]));
  const w = cx + maxR + 2;
  const top = Math.min(...circles.map((c) => c[1] - c[2]));
  const h = -top + 1;
  const ras = new Raster(w, h);
  ras.clearAll();
  const [lit, body, shade] = pal.cloud.map(rgb);
  for (let y = top; y <= 0; y++)
    for (let x = 0; x < w; x++) {
      let hit: [number, number, number] | null = null;
      for (const c of circles)
        if ((x - c[0]) ** 2 + (y - c[1]) ** 2 <= c[2] * c[2])
          if (!hit || c[1] - c[2] < hit[1] - hit[2]) hit = c;
      if (!hit) continue;
      const fromBase = -y;
      const fromTop = y - (hit[1] - hit[2]);
      let c = body;
      if (fromBase === 0) c = shade;
      else if (fromBase <= 2 && bayer(x, y) < 0.55 - fromBase * 0.15) c = shade;
      else if (fromTop <= 1 && x <= hit[0] + 1) c = lit;
      ras.set(x, y - top, c, 0);
    }
  return ras.canvas();
}

/** one keyframe: the static scene in one palette */
function buildKey(g: Geo, pal: Pal, seed: number, phase: Phase) {
  const { W, H, hz, gt, ft } = g;
  const r = rng(seed);
  // the sky alone, then the land (bank, bridge, water) on a clear layer, so the sun and moon can pass behind the land
  const skyR = new Raster(W, hz);
  skyR.ramp(0, hz, pal.sky, K_SKY);
  const bg = new Raster(W, H);
  bg.clearAll();
  const { bx0 } = bridgeSpan(W);
  const bankLights = drawBank(bg, g, pal, r, seed, bx0);
  const bridgeLights = drawBridge(bg, g, pal);
  bg.ramp(hz, gt, pal.water, 9);
  // and on below the ghat's line, down to the dissolving edge, a touch deeper
  bg.ramp(gt, H, pal.water.slice(-2), 9);

  // the bank and bridge mirrored into the water, in water tones, fading with depth
  const refl = new Raster(W, H);
  refl.clearAll();
  for (let y = hz; y < gt; y++) {
    const sy = hz - 1 - Math.round((y - hz) * 1.1);
    if (sy < 0) continue;
    const fade = 1 - (y - hz) / Math.max(1, gt - hz);
    for (let x = 0; x < W; x++) {
      const k = bg.kindAt(x, sy);
      if ((k === K_BANK || k === K_BRIDGE) && fade * fade * 0.9 > bayer(x, y))
        refl.set(x, y, pal.refl, 1);
    }
  }

  // the ghat in front, then the dissolving edge into the page
  const front = new Raster(W, H);
  front.clearAll();
  // stone steps: a thin lit tread, a riser that gets deeper towards the viewer, a soft shadow under each lip, the
  // stone's own speckle instead of ruled joints, and the lowest step darkened where the river wets it
  const steps = pal.stone.length;
  const sh = Math.max(2, Math.floor((ft - gt) / steps));
  const top = rgb(pal.stoneTop);
  const edge = rgb(pal.stoneEdge);
  const wet = rgb(pal.refl);
  const blend = (a: RGB, b: RGB, f: number): RGB => [
    Math.round(a[0] + (b[0] - a[0]) * f),
    Math.round(a[1] + (b[1] - a[1]) * f),
    Math.round(a[2] + (b[2] - a[2]) * f),
  ];
  const hash = (x: number, y: number) => {
    const v = Math.sin(x * 127.1 + y * 311.7 + seed) * 43758.5453;
    return v - Math.floor(v);
  };
  const crack = noise1(seed + 17);
  // the ghat sits under the podium: from a little left of the first plinth to the right edge (full width on phones)
  const gx = g.plinths.length
    ? Math.max(0, Math.min(...g.plinths.map((p) => p.x)) - 12)
    : Math.round(W * 0.55);
  for (let s = 0; s < steps; s++) {
    const y0 = gt + s * sh;
    const y1 = s === steps - 1 ? H : y0 + sh;
    const face = rgb(pal.stone[s]);
    const tread = blend(face, top, 0.75);
    const dark = blend(face, edge, 0.55);
    // each lower step reaches further out into the river, so the ghat's end is a staircase
    const xs = Math.max(0, gx - s * 4);
    for (let y = y0; y < y1; y++)
      for (let x = xs; x < W; x++) {
        let c = face;
        if (y === y0) c = tread;
        else if (y === y0 + 1) c = blend(face, top, 0.3);
        else if (y === y1 - 1 && s < steps - 1 && bayer(x, y) < 0.5) c = dark;
        else {
          const h = hash(x, y);
          if (h < 0.05) c = blend(face, edge, 0.35);
          else if (h > 0.97) c = blend(face, top, 0.45);
        }
        // the water's edge: the first step is wet and darker, fading up the riser
        if (s === 0 && y - y0 < 3) c = blend(c, wet, 0.35 - (y - y0) * 0.1);
        // the step's open end catches less light
        if (x === xs && xs > 0) c = blend(c, edge, 0.5);
        front.set(x, y, c, 0);
      }
    // a few irregular joints between slabs, only on the riser
    for (
      let x = Math.max(0, gx - s * 4) + 5 + s * 7;
      x < W;
      x += 26 + Math.round(crack(x / 9 + s) * 22)
    )
      for (let y = y0 + 2; y < y1 - 1; y++)
        if (bayer(x, y) < 0.75) front.set(x, y, blend(face, edge, 0.45), 0);
  }
  // the dissolving edge into the page: a mask punched out of the whole scene at the end of each frame, so the river
  // and the ghat both break up into the page (boat.dev's divider)
  const holes = new Raster(W, H);
  holes.clearAll();
  const n3 = noise1(seed + 11);
  const er = rng(seed + 13);
  const span = Math.max(4, H - ft);
  for (let x = 0; x < W; x++) {
    const e =
      ft + Math.round(n3(x / 3.5) * span * 0.55 + (er() < 0.2 ? er() * 3 : 0));
    for (let y = ft - 2; y < H; y++) {
      const t = (y - (ft - 2)) / Math.max(1, e - (ft - 2) + 4);
      const keep = y < e ? 1 - t * 0.55 : 0.45 - (y - e) * 0.12;
      if (keep < bayer(x, y)) holes.set(x, y, [0, 0, 0], 0);
    }
  }

  // the top three's plinths, on the same grid as the ghat they stand on
  drawPlinths(
    {
      set: (x, y, c) => front.set(x, y, c, 0),
      get: (x, y) => {
        const i = (y * W + x) * 4;
        return [front.px[i], front.px[i + 1], front.px[i + 2], front.px[i + 3]];
      },
      dim: (x, y, k) => {
        if (x < 0 || y < 0 || x >= W || y >= H) return;
        const i = (y * W + x) * 4;
        if (!front.px[i + 3]) return; // only on the ghat, never the river behind
        for (let c = 0; c < 3; c++)
          front.px[i + c] = Math.round(front.px[i + c] * k);
      },
    },
    g.plinths,
    pal,
    phase,
  );

  // cloud sprites in this palette (same shapes in every keyframe)
  const cr = rng(seed + 21);
  const { far, near } = cloudCounts(W);
  const clouds: HTMLCanvasElement[] = [];
  for (let i = 0; i < far; i++) clouds.push(cumulus(pal, cr, 0.45));
  for (let i = 0; i < near; i++)
    clouds.push(cumulus(pal, cr, W < 200 ? 0.8 : 1));

  return {
    sky: skyR.canvas(),
    bg: bg.canvas(),
    refl: refl.canvas(),
    front: front.canvas(),
    holes: holes.canvas(),
    gx,
    sh,
    clouds,
    lights: [...bankLights, ...bridgeLights],
    land: bg,
  };
}
const cloudCounts = (W: number) => ({
  far: Math.max(3, Math.round(W / 60)),
  near: Math.max(2, Math.round(W / 85)),
});

/** what every keyframe shares: where the lights, stars, clouds, boats and glints are */
function buildShared(g: Geo, seed: number, key: ReturnType<typeof buildKey>) {
  const { W, hz, gt } = g;
  // lights switch on at their own darkness, so a bank fills with windows one by one
  const lr = rng(seed + 51);
  const lights = key.lights.map((l) => ({
    ...l,
    th: l.th || 0.3 + lr() * 0.55,
    phase: l.phase || lr() * 6.28,
  }));
  const sr = rng(seed + 61);
  const stars: Star[] = [];
  const nStars = Math.round((W * hz) / 170);
  for (let i = 0; i < nStars; i++) {
    const x = Math.floor(sr() * W);
    const y = Math.floor(sr() * hz * 0.72);
    const th = 0.45 + sr() * 0.5;
    const ph = sr() * 6.28;
    const c = sr() < 0.25 ? "#c9d6ff" : "#ffffff";
    if (x < g.textW && y > hz * 0.18 && sr() < 0.85) continue;
    // none behind the header, where they would show through the search field and the menu
    if (y < g.top) continue;
    if (key.land.px[(y * W + x) * 4 + 3] === 0)
      stars.push({ x, y, th, phase: ph, c });
  }
  const cr = rng(seed + 71);
  const { far, near } = cloudCounts(W);
  const cspan = W + 80;
  const clouds: CloudMeta[] = [];
  for (let i = 0; i < far; i++)
    clouds.push({
      x: (i / far) * cspan + cr() * 30,
      y: Math.round((0.1 + cr() * 0.4) * hz),
      speed: 0.8,
    });
  for (let i = 0; i < near; i++)
    clouds.push({
      x: (i / near) * cspan + cr() * 40,
      y: Math.round((0.18 + cr() * 0.32) * hz),
      speed: 1.7 + cr() * 0.6,
    });
  const br = rng(seed + 31);
  const nb = Math.max(2, Math.round(W / 90));
  const depth = gt - hz;
  const boats: Boat[] = Array.from({ length: nb }, (_, i) => {
    const d = (i + 0.5 + br() * 0.4) / nb;
    return {
      x: br() * (W + 40),
      y: Math.round(hz + 3 + d * (depth - 7)),
      len: Math.round(7 + d * 9),
      speed: (0.6 + br() * 0.9) * (0.6 + d * 0.7) * (br() < 0.5 ? -1 : 1),
      sail: i,
      phase: br() * 6.28,
    };
  });
  const gr = rng(seed + 41);
  const glints: Streak[] = Array.from(
    { length: Math.round((W * depth) / 70) },
    () => ({
      x: gr() * W,
      y: hz + 1 + Math.floor(gr() * (g.ft - hz - 2)),
      len: 2 + Math.floor(gr() * 5),
      phase: gr() * 6.28,
      hi: gr() >= 0.7,
    }),
  );
  const pr = rng(seed + 81);
  const path: Streak[] = [];
  for (let y = hz + 1; y < gt - 1; y += 2) {
    const spread = 2 + (y - hz) * 0.55;
    path.push({
      x: -spread / 2 + pr() * spread * 0.4,
      y,
      len: Math.max(2, Math.round(spread * (0.3 + pr() * 0.5))),
      phase: pr() * 6.28,
      hi: false,
    });
  }
  return { lights, stars, clouds, boats, glints, path };
}

/**
 * A smooth bloom of light (boat.dev's soft glow): a radial falloff in alpha, stretched to an ellipse. Drawn into the
 * low-resolution canvas it becomes soft, even bands of whole cells, never the crawling dots of a dither that moves.
 */
function bloom(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  rgbStr: string,
  alpha: number,
) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, `rgba(${rgbStr},${alpha})`);
  g.addColorStop(0.25, `rgba(${rgbStr},${alpha * 0.55})`);
  g.addColorStop(0.6, `rgba(${rgbStr},${alpha * 0.18})`);
  g.addColorStop(1, `rgba(${rgbStr},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
  ctx.restore();
}

// ---- the light: where the sun or the moon is at time u (0 sunrise, 0.25 noon, 0.5 sunset, 0.75 midnight) ----
const KEYS: Phase[] = ["night", "dawn", "day", "dusk"];
/** how dark each keyframe's sky is behind the text: light text above 0.5 */
const DARKNESS: Record<Phase, number> = {
  day: 0,
  dawn: 0.1,
  dusk: 0.8,
  night: 1,
};
function lightAt(u: number) {
  const s = Math.sin(2 * Math.PI * u); // the sun's height, -1..1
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
  const night = smooth(0.18, -0.2, s);
  // the body that is up, and how far along its arc it is
  const moon = u >= 0.5;
  const p = (moon ? u - 0.5 : u) / 0.5;
  return { s, a, b, f, night, moon, p };
}

export function RiverSky({ seed = 11 }: { seed?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current;
    const host = cv?.parentElement;
    const ctx = cv?.getContext("2d");
    if (!cv || !host || !ctx) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const pinned = pinnedMoment();
    let geo: Geo | null = null;
    let keys: Record<Phase, ReturnType<typeof buildKey>> | null = null;
    let shared: ReturnType<typeof buildShared> | null = null;
    let raf = 0;
    let visible = true;
    let last = 0;
    let dark = host.dataset.dark === "1";
    const t0 = performance.now();

    const layout = () => {
      const st = getComputedStyle(host);
      const num = (v: string, d: number) =>
        Number.parseFloat(st.getPropertyValue(v)) || d;
      const cw = host.clientWidth;
      const ch = host.clientHeight;
      const P = num("--sky-px", 4);
      const W = Math.ceil(cw / P);
      const H = Math.ceil(ch / P);
      const hz = Math.round(num("--sky-horizon", ch * 0.6) / P);
      const ft = H - Math.round(num("--sky-fade", 40) / P);
      const gt = ft - Math.round(num("--sky-ghat", 48) / P);
      const text = host.querySelector(".px-sky-text");
      const textW = text
        ? Math.round(text.getBoundingClientRect().right / P)
        : Math.round(W * 0.45);
      // each plinth placeholder becomes cells; its foot snaps to the nearest step edge so it stands on a tread
      const hr = host.getBoundingClientRect();
      const sh = Math.max(2, Math.floor((ft - gt) / PALETTES.day.stone.length));
      const plinths: Plinth[] = [];
      for (const el of host.querySelectorAll<HTMLElement>(".px-figs .blk")) {
        const b = el.getBoundingClientRect();
        if (!b.width) continue;
        const x = Math.round((b.left - hr.left) / P);
        const w = Math.round((b.right - hr.left) / P) - x;
        const h = Math.round(b.height / P);
        let foot = Math.round((b.bottom - hr.top) / P);
        const k = Math.round((foot - gt) / sh);
        if (k >= 0 && k < PALETTES.day.stone.length) foot = gt + k * sh;
        const place = Number(el.closest("li")?.dataset.place) || 0;
        plinths.push({ x, y: foot - h, w, h, place });
      }
      geo = {
        W,
        H,
        hz,
        gt,
        ft,
        textW,
        arc: num("--sky-arc", 0.72),
        plinths,
        top: Math.ceil(num("--hdr", 72) / P) + 1,
      };
      cv.width = W;
      cv.height = H;
      cv.style.width = `${W * P}px`;
      cv.style.height = `${H * P}px`;
      const built = {} as Record<Phase, ReturnType<typeof buildKey>>;
      for (const k of KEYS) built[k] = buildKey(geo, PALETTES[k], seed, k);
      keys = built;
      shared = buildShared(geo, seed, built.night);
      host.dataset.drawn = "";
      draw(performance.now(), true);
    };

    const draw = (now: number, force = false) => {
      if (!geo || !keys || !shared) return;
      if (!force && now - last < 50) return;
      last = now;
      const t = still.matches ? 0 : (now - t0) / 1000;
      const u =
        pinned !== null
          ? pinned
          : still.matches
            ? 0.3
            : (START + t / CYCLE) % 1;
      const L = lightAt(u);
      const A = keys[L.a];
      const B = keys[L.b];
      const pa = PALETTES[L.a];
      const pb = PALETTES[L.b];
      const col = (k: "hull" | "hullD") => mix(pa[k], pb[k], L.f);
      const bird = pa.bird ?? pb.bird ?? "#3f6684";
      const { W, H, hz, gt, arc } = geo;

      // text and header follow how dark the sky behind them is (not the hour), with hysteresis so they never flicker
      const shade = DARKNESS[L.a] + (DARKNESS[L.b] - DARKNESS[L.a]) * L.f;
      const nowDark = dark ? shade > 0.42 : shade > 0.58;
      if (nowDark !== dark) {
        dark = nowDark;
        if (dark) host.dataset.dark = "1";
        else delete host.dataset.dark;
      }

      ctx.clearRect(0, 0, W, H);
      ctx.globalAlpha = 1;
      ctx.drawImage(A.sky, 0, 0);
      if (L.f > 0) {
        ctx.globalAlpha = L.f;
        ctx.drawImage(B.sky, 0, 0);
        ctx.globalAlpha = 1;
      }

      // stars fade in as it gets dark, each at its own moment, and twinkle
      for (const s of shared.stars) {
        const a = smooth(s.th, s.th + 0.12, L.night);
        if (a <= 0) continue;
        const tw = Math.sin(t * 1.1 + s.phase);
        if (tw < -0.6) continue;
        ctx.globalAlpha = a * (tw > 0.4 ? 1 : 0.55);
        ctx.fillStyle = s.c;
        ctx.fillRect(s.x, s.y, 1, 1);
      }
      ctx.globalAlpha = 1;

      // the sun or moon on its arc at the right: up from the horizon, over, and down behind the bridge
      // the arc rises and sets inside the bridge's open middle span (sunset through Howrah's truss), peaking between
      const ox = Math.round(W * (0.8 + 0.075 * Math.cos(Math.PI * L.p)));
      const oy = Math.round(hz - Math.sin(Math.PI * L.p) * arc * hz + 2);
      const el = Math.sin(Math.PI * L.p); // 0 at the horizon, 1 at the top
      const sr = Math.max(3, Math.round(Math.min(hz * 0.045, 6)));
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, W, hz - 1);
      ctx.clip();
      if (!L.moon) {
        const low = 1 - smooth(0.05, 0.45, el);
        // a wide soft bloom and a tight bright one; warmer and larger as the sun gets low
        const warm = low > 0.5 ? "255,206,150" : "255,248,226";
        bloom(
          ctx,
          ox,
          oy,
          sr * (8 + low * 6),
          sr * (8 + low * 6),
          warm,
          0.32 + low * 0.2,
        );
        bloom(ctx, ox, oy, sr * 3, sr * 3, "255,252,236", 0.75);
        ctx.fillStyle = low > 0.5 ? "#ffe2a6" : "#fffbea";
        for (let y = -sr; y <= sr; y++) {
          const hw = Math.round(Math.sqrt(sr * sr - y * y));
          ctx.fillRect(ox - hw, oy + y, hw * 2 + 1, 1);
        }
      } else {
        bloom(ctx, ox, oy, sr * 7, sr * 7, "170,190,255", 0.22 * L.night);
        bloom(ctx, ox, oy, sr * 2.6, sr * 2.6, "220,228,255", 0.35 * L.night);
        ctx.fillStyle = "#f6f2dc";
        for (let y = -sr; y <= sr; y++)
          for (let x = -sr; x <= sr; x++) {
            if (x * x + y * y > sr * sr) continue;
            // a crescent: the disc less an offset disc
            if (Math.hypot(x - sr * 0.55, y + sr * 0.35) < sr * 0.92) continue;
            ctx.fillRect(ox + x, oy + y, 1, 1);
          }
      }
      ctx.restore();
      // clouds: small faint puffs far away drift slowly, nearer cumulus faster, both leftward, wrapping round
      const span = W + 80;
      const nFar = cloudCounts(W).far;
      shared.clouds.forEach((c, i) => {
        const x = Math.round(
          ((((c.x - t * c.speed) % span) + span) % span) - 60,
        );
        const k = i < nFar ? 0.55 : 1;
        ctx.globalAlpha = k;
        ctx.drawImage(A.clouds[i], x, c.y);
        if (L.f > 0) {
          ctx.globalAlpha = L.f * k;
          ctx.drawImage(B.clouds[i], x, c.y);
        }
      });
      ctx.globalAlpha = 1;
      // the land in front of the sky: the sun and moon rise and set behind the bank and the bridge
      ctx.drawImage(A.bg, 0, 0);
      if (L.f > 0) {
        ctx.globalAlpha = L.f;
        ctx.drawImage(B.bg, 0, 0);
        ctx.globalAlpha = 1;
      }
      // a low sun throws a wide haze over the horizon, washing the far bank and the bridge (boat.dev's big moment)
      if (!L.moon) {
        const low = 1 - smooth(0.04, 0.5, Math.sin(Math.PI * L.p));
        if (low > 0) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, W, gt);
          ctx.clip();
          // the haze spreads along the horizon and lies on the water below it
          bloom(ctx, ox, hz, W * 0.42, hz * 0.3, "255,200,140", low * 0.5);
          bloom(
            ctx,
            ox,
            Math.min(hz, oy),
            sr * 6,
            sr * 5,
            "255,226,170",
            low * 0.55,
          );
          ctx.restore();
        }
      }

      // birds by day
      if (L.night < 0.5) {
        ctx.fillStyle = bird;
        ctx.globalAlpha = 1 - L.night * 2;
        for (let b = 0; b < 2; b++) {
          const bx = Math.round(
            ((t * (2.4 + b) + b * W * 0.45) % (W + 30)) - 15,
          );
          const by = Math.round(
            hz * (0.22 + b * 0.12) + Math.sin(t * 0.7 + b) * 1.5,
          );
          const up = Math.floor(t * 3 + b) % 2 === 0;
          ctx.fillRect(bx + 1, by, 1, 1);
          ctx.fillRect(bx, by + (up ? -1 : 0), 1, 1);
          ctx.fillRect(bx + 2, by + (up ? -1 : 0), 1, 1);
        }
        ctx.globalAlpha = 1;
      }

      // lights: windows, the temple's lamps, the bridge, each on at its own darkness
      const on: Light[] = [];
      for (const l of shared.lights) {
        const a = smooth(l.th, l.th + 0.06, L.night);
        if (a <= 0) continue;
        if (l.red) {
          if (Math.sin(t * 2.2 + l.x) < 0) continue;
          ctx.fillStyle = RED;
        } else {
          // a few windows go dark and light again
          if (l.phase > 5.9 && Math.sin(t * 0.4 + l.x) > 0.7) continue;
          ctx.fillStyle = LAMP;
        }
        ctx.globalAlpha = a;
        ctx.fillRect(l.x, l.y, 1, 1);
        on.push(l);
      }
      ctx.globalAlpha = 1;

      // the river breaks up the reflections row by row
      for (let y = hz; y < gt; y++) {
        const depth = (y - hz) / Math.max(1, gt - hz);
        const dx = Math.round(
          Math.sin(y * 0.9 + t * 1.7) * (0.6 + depth * 1.6),
        );
        ctx.globalAlpha = 1;
        ctx.drawImage(A.refl, 0, y, W, 1, dx, y, W, 1);
        if (L.f > 0) {
          ctx.globalAlpha = L.f;
          ctx.drawImage(B.refl, 0, y, W, 1, dx, y, W, 1);
        }
      }
      ctx.globalAlpha = 1;
      // every light stretches into the water
      ctx.fillStyle = LAMP_REFL;
      for (const l of on) {
        const my = hz + (hz - 1 - l.y);
        const len = 2 + Math.round((hz - l.y) * 0.3);
        ctx.fillStyle = l.red ? RED : LAMP_REFL;
        for (let k = 0; k < len; k += 2) {
          const y = my + k - (len >> 1);
          if (y <= hz || y >= gt) continue;
          const dx = Math.round(Math.sin(y * 0.9 + t * 1.7) * 1.2);
          ctx.globalAlpha = 0.85 - k / (len + 2);
          ctx.fillRect(l.x + dx, y, 1, 1);
        }
      }
      ctx.globalAlpha = 1;

      // glints, and the light's path on the water under the sun or moon
      for (const gl of shared.glints) {
        const o = Math.sin(t * 1.3 + gl.phase);
        if (o < 0.2) continue;
        const x = Math.round((((gl.x - t * 0.8) % W) + W) % W);
        ctx.fillStyle = gl.hi
          ? mix(pa.glint[1], pb.glint[1], L.f)
          : mix(pa.glint[0], pb.glint[0], L.f);
        ctx.fillRect(x, gl.y, o > 0.7 ? gl.len : Math.max(1, gl.len - 2), 1);
      }
      const strength = L.moon ? 0.75 * L.night : 0.35 + 0.65 * (1 - el);
      if (oy < hz) {
        ctx.fillStyle = L.moon ? "#c9d2ef" : el < 0.4 ? "#ffd59a" : "#f1fbff";
        for (const sp of shared.path) {
          if (Math.sin(t * 2.1 + sp.phase) < -0.3) continue;
          ctx.globalAlpha = strength;
          ctx.fillRect(
            Math.round(ox + sp.x + Math.sin(t + sp.phase) * 1.2),
            sp.y,
            sp.len,
            1,
          );
        }
        ctx.globalAlpha = 1;
      }

      // country boats: a dark hull with a raised bow and stern, a sail, a lantern after dark
      for (const b of shared.boats) {
        const s2 = W + 40;
        const x = Math.round(((((b.x + t * b.speed) % s2) + s2) % s2) - 20);
        const y = b.y + (Math.sin(t * 1.1 + b.phase) > 0.35 ? 1 : 0);
        const dir = b.speed > 0 ? 1 : -1;
        const sailH = Math.round(b.len * 0.7);
        ctx.fillStyle = "rgba(20,30,60,0.3)";
        ctx.fillRect(x + 1, y + 2, b.len - 2, 1);
        ctx.fillRect(x + 2, y + 4, b.len - 4, 1);
        ctx.fillStyle = col("hull");
        ctx.fillRect(x, y, b.len, 1);
        ctx.fillRect(dir > 0 ? x + b.len : x - 1, y - 1, 1, 1);
        ctx.fillRect(dir > 0 ? x - 1 : x + b.len, y - 1, 1, 1);
        ctx.fillStyle = col("hullD");
        ctx.fillRect(x + 1, y + 1, b.len - 2, 1);
        const mast = x + Math.round(b.len * 0.5);
        ctx.fillRect(mast, y - sailH - 1, 1, sailH + 1);
        ctx.fillStyle = mix(
          pa.sail[b.sail % pa.sail.length],
          pb.sail[b.sail % pb.sail.length],
          L.f,
        );
        for (let k = 0; k < sailH; k++) {
          const w = Math.max(1, Math.round((k + 1) * 0.55));
          ctx.fillRect(dir > 0 ? mast + 1 : mast - w, y - sailH + k, w, 1);
        }
        const lantern = smooth(0.35, 0.5, L.night);
        if (lantern > 0) {
          ctx.globalAlpha = lantern;
          ctx.fillStyle = LAMP;
          ctx.fillRect(dir > 0 ? x + b.len - 1 : x, y - 1, 1, 1);
          ctx.fillStyle = LAMP_REFL;
          ctx.fillRect(dir > 0 ? x + b.len - 1 : x, y + 3, 1, 2);
          ctx.globalAlpha = 1;
        }
      }

      // small waves lapping along the ghat's edge and at the end of each step
      ctx.fillStyle = mix(pa.foam, pb.foam, L.f);
      for (let x = A.gx; x < W; x++) {
        const w = Math.sin(x * 0.31 + t * 1.4) + Math.sin(x * 0.11 - t * 0.8);
        if (w > 1.05) ctx.fillRect(x, gt - 1, 1, 1);
        else if (w > 0.55 && (x & 1) === 0) ctx.fillRect(x, gt - 2, 1, 1);
      }
      if (A.gx > 0)
        for (let k = 0; k < 4; k++) {
          const xs = A.gx - k * 4 - 1;
          const y = gt + k * A.sh + 1;
          if (Math.sin(t * 1.6 + k * 1.3) > -0.2) ctx.fillRect(xs, y, 1, 1);
          if (Math.sin(t * 1.6 + k * 1.3 + 1.5) > 0.3)
            ctx.fillRect(xs - 1, y + 1, 1, 1);
        }
      ctx.drawImage(A.front, 0, 0);
      if (L.f > 0) {
        ctx.globalAlpha = L.f;
        ctx.drawImage(B.front, 0, 0);
        ctx.globalAlpha = 1;
      }
      ctx.globalCompositeOperation = "destination-out";
      ctx.drawImage(A.holes, 0, 0);
      ctx.globalCompositeOperation = "source-over";
    };

    const loop = (now: number) => {
      draw(now);
      raf =
        visible && !document.hidden && !still.matches && pinned === null
          ? requestAnimationFrame(loop)
          : 0;
    };
    // a pinned moment still has moving water and clouds
    const loopPinned = (now: number) => {
      draw(now);
      raf =
        visible && !document.hidden && !still.matches
          ? requestAnimationFrame(loopPinned)
          : 0;
    };
    const start = () => {
      if (!raf && visible && !document.hidden && !still.matches)
        raf = requestAnimationFrame(pinned !== null ? loopPinned : loop);
    };

    layout();
    start();
    const ro = new ResizeObserver(() => layout());
    ro.observe(host);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      start();
    });
    io.observe(host);
    const onVis = () => start();
    document.addEventListener("visibilitychange", onVis);
    const onMotion = () => {
      draw(performance.now(), true);
      start();
    };
    still.addEventListener("change", onMotion);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      still.removeEventListener("change", onMotion);
    };
  }, [seed]);

  return <canvas ref={ref} className="px-sky-cv" aria-hidden />;
}
