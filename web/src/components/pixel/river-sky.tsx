"use client";

// The board's hero scene: the Hooghly at Kolkata in pixels, full width behind the header and the hero, after boat.dev.
// Drawn at low resolution (one scene pixel = P CSS pixels) and scaled up with pixelated rendering, so every edge sits on a
// whole cell. The time of day follows the visitor's clock (dawn, day, dusk, night; `?sky=` pins one): at dusk and night
// the far bank and the bridge turn to silhouettes and their lights come on, stars come out and the moon rises.
// Static parts (sky, sun or moon, the far bank with its towers, houses, temple and dome, the cantilever bridge, the ghat
// and the dissolving bottom edge) are drawn once per size and phase. Per frame only the moving parts are drawn: clouds in
// two layers, birds, stars and windows that twinkle, the river breaking up the reflections, light on the water and
// country boats drifting and bobbing. Motion is constant and slow (linear, whole-cell steps); it pauses off screen and in
// a hidden tab, and under reduced motion one still frame is drawn.
import { useEffect, useRef } from "react";
import { drawPlinths, type Plinth } from "./podium-art";
import { PALETTES, type Pal } from "./sky-palette";
import { currentPhase, type Phase } from "./sky-phase";

type RGB = [number, number, number];
const rgb = (h: string): RGB => [
  Number.parseInt(h.slice(1, 3), 16),
  Number.parseInt(h.slice(3, 5), 16),
  Number.parseInt(h.slice(5, 7), 16),
];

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
const K_ORB = 3;
const K_LIGHT = 4;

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
  phase: Phase;
  plinths: Plinth[];
};
type Dot = { x: number; y: number; phase: number; c?: string };
type Streak = Dot & { len: number };
type Cloud = { x: number; y: number; sprite: HTMLCanvasElement; speed: number };
type Boat = {
  x: number;
  y: number;
  len: number;
  speed: number;
  sail: string;
  phase: number;
};

// ---- the far bank: towers behind, then houses, a domed building and a temple, then trees ----
function drawBank(
  bg: Raster,
  g: Geo,
  pal: Pal,
  r: () => number,
  seed: number,
  bridgeX: number,
) {
  const { W, hz } = g;
  const lights: Dot[] = [];
  const lit = (x: number, y: number, share: number) => {
    if (pal.lamp && r() < share) {
      bg.set(x, y, pal.lamp, K_LIGHT);
      lights.push({ x, y, phase: r() * 6.28 });
    } else bg.set(x, y, pal.window, K_BANK);
  };
  // far modern towers, in the sky's colour
  let x = Math.floor(r() * 10);
  while (x < Math.min(W, bridgeX + 20)) {
    const w = 3 + Math.floor(r() * 4);
    const h = 7 + Math.floor(r() * Math.min(14, hz * 0.18));
    bg.rect(x, hz - h, w, h, pal.tower);
    if (r() < 0.35) bg.rect(x + (w >> 1), hz - h - 2, 1, 2, pal.tower);
    for (let wy = hz - h + 2; wy < hz - 2; wy += 2)
      for (let wx = x + 1; wx < x + w - 1; wx += 2)
        if (pal.lamp && r() < pal.lights * 0.35) lit(wx, wy, 1);
    x += w + 3 + Math.floor(r() * 16);
  }
  // a low line of far trees along the whole bank
  const n1 = noise1(seed + 3);
  for (let i = 0; i < W; i++) {
    const h = 1 + Math.round(n1(i / 6) * 3);
    for (let y = hz - h; y < hz; y++) bg.set(i, y, pal.bankFar);
  }
  // riverside buildings
  const domeAt = Math.round(W * 0.13);
  const templeAt = Math.round(W * 0.36);
  x = Math.floor(r() * 4);
  while (x < bridgeX + 8) {
    if (Math.abs(x - domeAt) < 6) {
      // a colonial block with a central dome
      const w = 15;
      const h = 7;
      bg.rect(x, hz - h, w, h, pal.house[0]);
      bg.rect(x + w - 1, hz - h, 1, h, pal.houseSide);
      bg.rect(x, hz - h - 1, w, 1, pal.houseSide);
      const cx = x + 7;
      for (let dy = 0; dy <= 4; dy++) {
        const half = Math.round(Math.sqrt(16 - (4 - dy) ** 2));
        bg.rect(
          cx - half,
          hz - h - 1 - (4 - dy) - 1,
          half * 2 + 1,
          1,
          pal.temple,
        );
      }
      bg.rect(cx, hz - h - 7, 1, 2, pal.templeTip);
      for (let wx = x + 1; wx < x + w - 1; wx += 2)
        for (let wy = hz - h + 2; wy < hz - 1; wy += 2) lit(wx, wy, pal.lights);
      x += w + 2;
      continue;
    }
    if (Math.abs(x - templeAt) < 6) {
      // a riverside temple: a plinth and three spires, the middle one tallest
      const w = 13;
      bg.rect(x, hz - 4, w, 4, pal.temple);
      bg.rect(x + w - 1, hz - 4, 1, 4, pal.houseSide);
      const spire = (cx: number, h: number, half: number) => {
        for (let k = 0; k < h; k++) {
          const hw = Math.max(0, Math.round(half * (1 - k / h)));
          bg.rect(cx - hw, hz - 5 - k, hw * 2 + 1, 1, pal.temple);
        }
        bg.set(cx, hz - 5 - h, pal.templeTip);
      };
      spire(x + 6, 10, 3);
      spire(x + 2, 6, 2);
      spire(x + 10, 6, 2);
      if (pal.lamp) {
        bg.set(x + 6, hz - 2, pal.lamp, K_LIGHT);
        lights.push({ x: x + 6, y: hz - 2, phase: 0 });
      }
      x += w + 2;
      continue;
    }
    const tall = r() < 0.25;
    const w = 5 + Math.floor(r() * 8);
    const h = tall ? 8 + Math.floor(r() * 5) : 4 + Math.floor(r() * 4);
    const c = pal.house[Math.floor(r() * pal.house.length)];
    bg.rect(x, hz - h, w, h, c);
    bg.rect(x + w - 1, hz - h, 1, h, pal.houseSide);
    bg.rect(x - (r() < 0.5 ? 0 : 1), hz - h - 1, w + 1, 1, pal.houseSide); // parapet
    if (r() < 0.2) bg.rect(x + 1, hz - h - 3, 2, 2, pal.houseSide); // a water tank
    for (let wy = hz - h + 2; wy < hz - 1; wy += 2)
      for (let wx = x + 1; wx < x + w - 1; wx += 2) lit(wx, wy, pal.lights);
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
  // the embankment line
  for (let i = 0; i < W; i++) bg.set(i, hz - 1, pal.bank);
  return lights;
}

// ---- the bridge: a cantilever truss after Howrah Bridge ----
function drawBridge(bg: Raster, g: Geo, pal: Pal) {
  const { W, hz } = g;
  const lights: Dot[] = [];
  const L = Math.max(90, W * 0.56);
  const bx0 = Math.round(W - L * 0.9);
  const bx1 = Math.round(bx0 + L);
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
  // deck
  bg.rect(bx0 - 4, deck, bx1 - bx0 + 8, 1, pal.steel, K_BRIDGE);
  bg.rect(bx0 - 4, deck + 1, bx1 - bx0 + 8, 1, pal.steelD, K_BRIDGE);
  // truss: a top chord, verticals every 3 cells and alternating diagonals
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
  // a second, lower chord gives the truss its depth
  for (let x = bx0; x <= bx1; x++) {
    const y = Math.round(chord(x) + (deck - chord(x)) * 0.5);
    if (deck - chord(x) > 6) bg.set(x, y, pal.steelD, K_BRIDGE);
  }
  // towers: two legs with X bracing, a cap, and piers down to the water
  for (const tx of [a, b]) {
    bg.rect(tx - 2, T - 1, 1, hz - T + 1, pal.steelD, K_BRIDGE);
    bg.rect(tx + 2, T - 1, 1, hz - T + 1, pal.steelD, K_BRIDGE);
    for (let y = T + 1; y + 4 <= deck; y += 4) {
      bg.line(tx - 2, y, tx + 2, y + 4, pal.steel, K_BRIDGE);
      bg.line(tx + 2, y, tx - 2, y + 4, pal.steel, K_BRIDGE);
    }
    bg.rect(tx - 3, T - 2, 7, 1, pal.steelD, K_BRIDGE);
    bg.rect(tx - 3, deck + 2, 7, hz - deck - 2, pal.steelD, K_BRIDGE);
    if (pal.lamp) {
      bg.set(tx, T - 3, "#ff6b5e", K_LIGHT);
      lights.push({ x: tx, y: T - 3, phase: 0, c: "#ff6b5e" });
    }
  }
  if (pal.lamp) {
    // lamps along the deck and the top chord
    for (let x = bx0; x < bx1; x += 3) {
      bg.set(x, deck - 1, pal.lamp, K_LIGHT);
      lights.push({ x, y: deck - 1, phase: x * 0.37 });
    }
    for (let x = bx0 + 2; x < bx1; x += 6) {
      const y = Math.round(chord(x)) - 1;
      bg.set(x, y, pal.lamp, K_LIGHT);
      lights.push({ x, y, phase: x * 0.21 });
    }
  }
  return { lights, x0: bx0 };
}

function drawOrb(bg: Raster, g: Geo, pal: Pal) {
  const { W, hz } = g;
  const ox = Math.round(W * pal.orbX);
  const oy = Math.round(hz * pal.orbY);
  const sr = Math.max(3, Math.round(Math.min(hz * 0.045, 6)));
  const hr = sr * (pal.moon ? 3.4 : 2.8);
  const halo = rgb(pal.halo);
  for (let y = Math.floor(oy - hr); y <= oy + hr; y++)
    for (let x = Math.floor(ox - hr); x <= ox + hr; x++) {
      if (y >= hz) continue;
      const d = Math.hypot(x - ox, (y - oy) * 1.1);
      if (d <= sr) {
        // the moon is a crescent: take a bite out of the disc
        if (
          pal.moon &&
          Math.hypot(x - ox - sr * 0.55, y - oy + sr * 0.35) < sr * 0.92
        )
          continue;
        bg.set(x, y, pal.orb, K_ORB);
      } else if (d < hr) {
        const k = (1 - (d - sr) / (hr - sr)) ** 1.7;
        if (k > bayer(x, y)) bg.set(x, y, halo, K_SKY);
      }
    }
  return { ox, oy };
}

// ---- clouds: puffy three-tone cumulus near, thin streaks far ----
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
  const base = 0;
  const w = cx + maxR + 2;
  const top = Math.min(...circles.map((c) => c[1] - c[2]));
  const h = base - top + 1;
  const ras = new Raster(w, h);
  ras.clearAll();
  const [lit, body, shade] = pal.cloud.map(rgb);
  for (let y = top; y <= base; y++)
    for (let x = 0; x < w; x++) {
      let hit: [number, number, number] | null = null;
      for (const c of circles)
        if ((x - c[0]) ** 2 + (y - c[1]) ** 2 <= c[2] * c[2]) {
          if (!hit || c[1] - c[2] < hit[1] - hit[2]) hit = c;
        }
      if (!hit) continue;
      const fromBase = base - y;
      const fromTop = y - (hit[1] - hit[2]);
      let c = body;
      if (fromBase === 0) c = shade;
      else if (fromBase <= 2 && bayer(x, y) < 0.55 - fromBase * 0.15) c = shade;
      else if (fromTop <= 1 && x <= hit[0] + 1) c = lit;
      ras.set(x, y - top, c, 0);
    }
  return ras.canvas();
}
function streak(pal: Pal, r: () => number) {
  const rows = 1 + Math.floor(r() * 2);
  const len = 14 + Math.floor(r() * 28);
  const ras = new Raster(len + 8, rows);
  ras.clearAll();
  for (let j = 0; j < rows; j++) {
    const off = j * (2 + Math.floor(r() * 4));
    const l = Math.max(6, len - j * (6 + Math.floor(r() * 6)));
    for (let i = 0; i < l; i++) ras.set(off + i, j, pal.streak, 0);
  }
  return ras.canvas();
}

function buildStatic(g: Geo, pal: Pal, seed: number) {
  const { W, H, hz, gt, ft } = g;
  const r = rng(seed);
  const bg = new Raster(W, H);
  bg.ramp(0, hz, pal.sky, K_SKY);
  const orb = drawOrb(bg, g, pal);
  const bridgePlan = Math.round(W - Math.max(90, W * 0.56) * 0.9);
  const bankLights = drawBank(bg, g, pal, r, seed, bridgePlan);
  const bridge = drawBridge(bg, g, pal);
  bg.ramp(hz, gt, pal.water, 9);

  // reflection: the bank and bridge mirrored into the water in water tones, lights as long vertical streaks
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
  const lights = [...bankLights, ...bridge.lights];
  if (pal.lamp)
    for (const l of lights) {
      const my = hz + (hz - 1 - l.y);
      const len = 2 + Math.round((hz - l.y) * 0.35);
      for (let k = 0; k < len; k++) {
        const y = my + k - Math.round(len / 2);
        if (y > hz && y < gt && bayer(l.x, y) < 0.85 - k / (len + 2))
          refl.set(l.x, y, l.c ?? pal.lampRefl, 1);
      }
    }

  // the sun's or moon's path on the water
  const path: Streak[] = [];
  for (let y = hz + 1; y < gt - 1; y += 2) {
    const spread = 2 + (y - hz) * 0.55;
    path.push({
      x: orb.ox - spread / 2 + r() * spread * 0.4,
      y,
      len: Math.max(2, Math.round(spread * (0.3 + r() * 0.5))),
      phase: r() * 6.28,
    });
  }

  // stars, only where the sky shows
  const stars: Dot[] = [];
  const nStars = Math.round((pal.stars * W * hz) / 190);
  for (let i = 0; i < nStars; i++) {
    const x = Math.floor(r() * W);
    const y = Math.floor(r() * hz * (pal.moon ? 0.7 : 0.4));
    // keep the sky behind the title and subtitle quiet
    if (x < g.textW && y > hz * 0.2 && r() < 0.8) continue;
    if (bg.kindAt(x, y) === K_SKY)
      stars.push({
        x,
        y,
        phase: r() * 6.28,
        c: r() < 0.25 ? "#c9d6ff" : "#ffffff",
      });
  }

  // ghat steps in front, then the dissolving edge into the page
  const front = new Raster(W, H);
  front.clearAll();
  const steps = pal.stone.length;
  const sh = Math.max(2, Math.floor((ft - gt) / steps));
  for (let s = 0; s < steps; s++) {
    const y0 = gt + s * sh;
    const y1 = s === steps - 1 ? H : y0 + sh;
    const c = rgb(pal.stone[s]);
    for (let y = y0; y < y1; y++)
      for (let x = 0; x < W; x++) front.set(x, y, c, 0);
    for (let x = 0; x < W; x++) front.set(x, y0, pal.stoneTop, 0);
    for (let x = 0; x < W; x++) front.set(x, y0 + 1, pal.stoneEdge, 0);
    const off = (s * 7) % 13;
    for (let x = off; x < W; x += 19 + ((x * 7) % 5))
      front.rect(x, y0 + 2, 1, sh - 2, pal.stoneEdge, 0);
  }
  for (let x = 0; x < W; x++)
    if (x % 3 !== 1) front.set(x, gt - 1, pal.foam, 0);
  const n3 = noise1(seed + 11);
  const span = Math.max(4, H - ft);
  for (let x = 0; x < W; x++) {
    const edge =
      ft + Math.round(n3(x / 3.5) * span * 0.55 + (r() < 0.2 ? r() * 3 : 0));
    for (let y = ft - 2; y < H; y++) {
      const t = (y - (ft - 2)) / Math.max(1, edge - (ft - 2) + 4);
      const keep = y < edge ? 1 - t * 0.55 : 0.45 - (y - edge) * 0.12;
      if (keep < bayer(x, y)) front.px[(y * W + x) * 4 + 3] = 0;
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
    g.phase,
  );

  // moving things
  const cr = rng(seed + 21);
  const clouds: Cloud[] = [];
  const near = Math.max(2, Math.round(W / 85));
  const far = Math.max(3, Math.round(W / 60));
  const cspan = W + 80;
  for (let i = 0; i < far; i++)
    clouds.push({
      x: (i / far) * cspan + cr() * 30,
      y: Math.round((0.1 + cr() * 0.4) * hz),
      sprite: streak(pal, cr),
      speed: 0.8,
    });
  for (let i = 0; i < near; i++)
    clouds.push({
      x: (i / near) * cspan + cr() * 40,
      y: Math.round((0.18 + cr() * 0.32) * hz),
      sprite: cumulus(pal, cr, W < 200 ? 0.8 : 1),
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
      sail: pal.sail[i % pal.sail.length],
      phase: br() * 6.28,
    };
  });
  const gr = rng(seed + 41);
  const glints: Streak[] = Array.from(
    { length: Math.round((W * depth) / 70) },
    () => ({
      x: gr() * W,
      y: hz + 1 + Math.floor(gr() * (depth - 2)),
      len: 2 + Math.floor(gr() * 5),
      phase: gr() * 6.28,
      c: gr() < 0.7 ? pal.glint[0] : pal.glint[1],
    }),
  );
  // a few windows that go dark and light again
  const blink = pal.lamp ? bankLights.filter((_, i) => i % 9 === 4) : [];

  return {
    bg: bg.canvas(),
    refl: refl.canvas(),
    front: front.canvas(),
    path,
    stars,
    clouds,
    boats,
    glints,
    blink,
  };
}

export function RiverSky({ seed = 11 }: { seed?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current;
    const host = cv?.parentElement;
    const ctx = cv?.getContext("2d");
    if (!cv || !host || !ctx) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let phase: Phase = (host.dataset.phase as Phase) || currentPhase();
    let pal = PALETTES[phase];
    let geo: Geo | null = null;
    let L: ReturnType<typeof buildStatic> | null = null;
    let raf = 0;
    let visible = true;
    let last = 0;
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
      // hidden or not laid out yet: wait for the ResizeObserver to call again with a real size
      if (!(W > 0 && H > 0)) return;
      const hz = Math.round(num("--sky-horizon", ch * 0.6) / P);
      const ft = H - Math.round(num("--sky-fade", 40) / P);
      const gt = ft - Math.round(num("--sky-ghat", 48) / P);
      const text = host.querySelector(".px-sky-text");
      const textW = text
        ? Math.round(text.getBoundingClientRect().right / P)
        : Math.round(W * 0.45);
      // each plinth placeholder becomes cells; its foot snaps to the nearest step edge so it stands on a tread
      const hr = host.getBoundingClientRect();
      const sh = Math.max(2, Math.floor((ft - gt) / pal.stone.length));
      const plinths: Plinth[] = [];
      for (const el of host.querySelectorAll<HTMLElement>(".px-figs .blk")) {
        const b = el.getBoundingClientRect();
        if (!b.width) continue;
        const x = Math.round((b.left - hr.left) / P);
        const w = Math.round((b.right - hr.left) / P) - x;
        const h = Math.round(b.height / P);
        let foot = Math.round((b.bottom - hr.top) / P);
        const k = Math.round((foot - gt) / sh);
        if (k >= 0 && k < pal.stone.length) foot = gt + k * sh;
        const place = Number(el.closest("li")?.dataset.place) || 0;
        plinths.push({ x, y: foot - h, w, h, place });
      }
      geo = { W, H, hz, gt, ft, textW, phase, plinths };
      cv.width = W;
      cv.height = H;
      cv.style.width = `${W * P}px`;
      cv.style.height = `${H * P}px`;
      L = buildStatic(geo, pal, seed);
      host.dataset.drawn = "";
      draw(performance.now(), true);
    };

    const draw = (now: number, force = false) => {
      if (!geo || !L) return;
      // ~20 frames a second is plenty for drifting pixels and keeps the work tiny
      if (!force && now - last < 50) return;
      last = now;
      const t = still.matches ? 0 : (now - t0) / 1000;
      const { W, H, hz, gt } = geo;
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(L.bg, 0, 0);
      for (const s of L.stars) {
        const on = Math.sin(t * 1.1 + s.phase);
        if (on < -0.55) continue;
        ctx.fillStyle = s.c ?? "#fff";
        ctx.globalAlpha = on > 0.4 ? 1 : 0.55;
        ctx.fillRect(s.x, s.y, 1, 1);
      }
      ctx.globalAlpha = 1;
      for (const b of L.blink) {
        if (Math.sin(t * 0.35 + b.phase * 3) > 0.6) {
          ctx.fillStyle = pal.houseSide;
          ctx.fillRect(b.x, b.y, 1, 1);
        }
      }
      const span = W + 80;
      for (const c of L.clouds) {
        const x = Math.round(
          ((((c.x - t * c.speed) % span) + span) % span) - 60,
        );
        ctx.drawImage(c.sprite, x, c.y);
      }
      if (pal.bird)
        for (let b = 0; b < 2; b++) {
          const bx = Math.round(
            ((t * (2.4 + b) + b * W * 0.45) % (W + 30)) - 15,
          );
          const by = Math.round(
            hz * (0.22 + b * 0.12) + Math.sin(t * 0.7 + b) * 1.5,
          );
          const up = Math.floor(t * 3 + b) % 2 === 0;
          ctx.fillStyle = pal.bird;
          ctx.fillRect(bx + 1, by, 1, 1);
          ctx.fillRect(bx, by + (up ? -1 : 0), 1, 1);
          ctx.fillRect(bx + 2, by + (up ? -1 : 0), 1, 1);
        }
      // the river breaks up the reflections row by row
      for (let y = hz; y < gt; y++) {
        const depth = (y - hz) / Math.max(1, gt - hz);
        const dx = Math.round(
          Math.sin(y * 0.9 + t * 1.7) * (0.6 + depth * 1.6),
        );
        ctx.drawImage(L.refl, 0, y, W, 1, dx, y, W, 1);
      }
      for (const gl of L.glints) {
        const on = Math.sin(t * 1.3 + gl.phase);
        if (on < 0.2) continue;
        const x = Math.round((((gl.x - t * 0.8) % W) + W) % W);
        ctx.fillStyle = gl.c ?? pal.glint[0];
        ctx.fillRect(x, gl.y, on > 0.7 ? gl.len : Math.max(1, gl.len - 2), 1);
      }
      ctx.fillStyle = pal.path;
      for (const sp of L.path) {
        if (Math.sin(t * 2.1 + sp.phase) < -0.3) continue;
        ctx.fillRect(
          Math.round(sp.x + Math.sin(t + sp.phase) * 1.2),
          sp.y,
          sp.len,
          1,
        );
      }
      // country boats: a dark hull with a raised bow and stern, a sail, a lantern after dark
      for (const b of L.boats) {
        const s2 = W + 40;
        const x = Math.round(((((b.x + t * b.speed) % s2) + s2) % s2) - 20);
        const y = b.y + (Math.sin(t * 1.1 + b.phase) > 0.35 ? 1 : 0);
        const dir = b.speed > 0 ? 1 : -1;
        const sailH = Math.round(b.len * 0.7);
        ctx.fillStyle = "rgba(20,30,60,0.3)";
        ctx.fillRect(x + 1, y + 2, b.len - 2, 1);
        ctx.fillRect(x + 2, y + 4, b.len - 4, 1);
        ctx.fillStyle = pal.hull;
        ctx.fillRect(x, y, b.len, 1);
        ctx.fillRect(dir > 0 ? x + b.len : x - 1, y - 1, 1, 1);
        ctx.fillRect(dir > 0 ? x - 1 : x + b.len, y - 1, 1, 1);
        ctx.fillStyle = pal.hullD;
        ctx.fillRect(x + 1, y + 1, b.len - 2, 1);
        const mast = x + Math.round(b.len * 0.5);
        ctx.fillRect(mast, y - sailH - 1, 1, sailH + 1);
        ctx.fillStyle = b.sail;
        for (let k = 0; k < sailH; k++) {
          const w = Math.max(1, Math.round((k + 1) * 0.55));
          ctx.fillRect(dir > 0 ? mast + 1 : mast - w, y - sailH + k, w, 1);
        }
        if (pal.lamp) {
          ctx.fillStyle = pal.lamp;
          ctx.fillRect(dir > 0 ? x + b.len - 1 : x, y - 1, 1, 1);
          ctx.fillStyle = pal.lampRefl;
          ctx.fillRect(dir > 0 ? x + b.len - 1 : x, y + 3, 1, 2);
        }
      }
      ctx.drawImage(L.front, 0, 0);
    };

    const loop = (now: number) => {
      draw(now);
      raf =
        visible && !document.hidden && !still.matches
          ? requestAnimationFrame(loop)
          : 0;
    };
    const start = () => {
      if (!raf && visible && !document.hidden && !still.matches)
        raf = requestAnimationFrame(loop);
    };
    // the hour turns: check once a minute and redraw the scene for the new time of day
    const tick = window.setInterval(() => {
      const p = currentPhase();
      if (p === phase) return;
      phase = p;
      pal = PALETTES[p];
      host.dataset.phase = p;
      layout();
    }, 60_000);

    host.dataset.phase = phase;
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
      window.clearInterval(tick);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      still.removeEventListener("change", onMotion);
    };
  }, [seed]);

  return <canvas ref={ref} className="px-sky-cv" aria-hidden />;
}
