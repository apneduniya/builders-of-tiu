"use client";

// The board's hero scene: the Hooghly at Kolkata in pixels, full width behind the header and the hero, after boat.dev.
// Drawn at low resolution (one scene pixel = P CSS pixels) and scaled up with pixelated rendering, so every edge sits on a
// whole cell. Static parts (sky, sun, far bank, bridge, ghat, the dissolving bottom edge) are drawn once per size; per frame
// only the moving parts are drawn: clouds drifting in two layers, birds, the river breaking up the reflections, light on the
// water and country boats drifting and bobbing. Motion is constant and slow (linear, whole-cell steps); it pauses off screen
// and in a hidden tab, and under reduced motion one still frame is drawn.
import { useEffect, useRef } from "react";

type RGB = [number, number, number];
const hex = (h: string): RGB => [
  Number.parseInt(h.slice(1, 3), 16),
  Number.parseInt(h.slice(3, 5), 16),
  Number.parseInt(h.slice(5, 7), 16),
];

// a soft daytime palette: far things take on the sky's colour (aerial perspective), near things keep their own
const SKY = [
  "#7cc8f0",
  "#8cd0f3",
  "#9dd8f6",
  "#b0e0f8",
  "#c4e9fa",
  "#d8f1fc",
].map(hex);
const WATER = ["#79c3e9", "#68b8e3", "#5aaddc", "#4da2d4", "#4598cc"].map(hex);
const SUN = hex("#fffbea");
const HALO = hex("#eef9fd");
const CLOUD = hex("#ffffff");
const CLOUD_SH = hex("#dcf0fa");
const CLOUD_FAR = hex("#eaf7fd");
const BANK_FAR = hex("#9ccbe0");
const BANK = hex("#7fb9d2");
const HOUSE = [hex("#cfe3ec"), hex("#e3eef2"), hex("#c6dae6")];
const STEEL = hex("#7ea4c2");
const STEEL_D = hex("#6b93b4");
const REFL = hex("#5d9fc8");
const REFL_SUN = hex("#e6f6fd");
const GLINT = [hex("#a6dcf5"), hex("#d3effb")];
const HULL = "#5b3b2b";
const HULL_D = "#43291d";
const SAIL = ["#f6f1e4", "#f3d9b0", "#e9e2d2"];
const STONE = ["#e2d6bd", "#d6c8ab", "#cbbb9b", "#c0ae8c"].map(hex);
const STONE_TOP = hex("#f2eadb");
const TREE = hex("#6aa6c2");
const STONE_EDGE = hex("#b5a383");
const FOAM = hex("#e3f5fc");
const BIRD = "#3f6684";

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

/** A pixel buffer with a "kind" per pixel, so reflections know what they mirror. */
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
  set(x: number, y: number, c: RGB, kind = 0) {
    x |= 0;
    y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = y * this.w + x;
    this.px[i * 4] = c[0];
    this.px[i * 4 + 1] = c[1];
    this.px[i * 4 + 2] = c[2];
    this.px[i * 4 + 3] = 255;
    this.kind[i] = kind;
  }
  rect(x: number, y: number, w: number, h: number, c: RGB, kind = 0) {
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) this.set(x + i, y + j, c, kind);
  }
  /** vertical ramp through colours, Bayer-dithered between steps */
  ramp(y0: number, y1: number, cols: RGB[]) {
    const n = cols.length - 1;
    for (let y = y0; y < y1; y++) {
      const t = ((y - y0) / Math.max(1, y1 - y0 - 1)) * n;
      const i = Math.min(n - 1, Math.floor(t));
      const f = t - i;
      for (let x = 0; x < this.w; x++)
        this.set(x, y, f > bayer(x, y) ? cols[i + 1] : cols[i]);
    }
  }
  canvas() {
    const c = document.createElement("canvas");
    c.width = this.w;
    c.height = this.h;
    c.getContext("2d")?.putImageData(this.data, 0, 0);
    return c;
  }
}

const K_BANK = 1;
const K_BRIDGE = 2;
const K_SUN = 3;

type Geo = {
  W: number;
  H: number;
  hz: number; // horizon row
  gt: number; // first row of the ghat
  ft: number; // first row of the dissolving edge
  sunX: number;
  sunY: number;
};

type Cloud = { x: number; y: number; rows: [number, number][]; far: boolean };
type Boat = {
  x: number;
  y: number;
  len: number;
  speed: number;
  sail: string;
  phase: number;
};
type Glint = { x: number; y: number; len: number; phase: number; c: number };

function buildStatic(g: Geo, seed: number) {
  const { W, H, hz, gt, ft } = g;
  const r = rng(seed);
  // sky, sun, far bank and bridge
  const bg = new Raster(W, H);
  bg.ramp(0, hz, SKY);
  const sr = Math.max(3, Math.round(hz * 0.04));
  const hr = sr * 2.8;
  for (let y = Math.floor(g.sunY - hr); y <= g.sunY + hr; y++)
    for (let x = Math.floor(g.sunX - hr); x <= g.sunX + hr; x++) {
      const d = Math.hypot(x - g.sunX, (y - g.sunY) * 1.1);
      if (d <= sr) bg.set(x, y, SUN, K_SUN);
      else if (d < hr && y < hz) {
        const k = (1 - (d - sr) / (hr - sr)) ** 1.6;
        if (k > bayer(x, y)) bg.set(x, y, HALO);
      }
    }
  // far bank: a low line of trees with houses, then nearer trees, on the horizon
  const n1 = noise1(seed + 3);
  const n2 = noise1(seed + 7);
  for (let x = 0; x < W; x++) {
    const far = 2 + Math.round(n1(x / 7) * 4);
    for (let y = hz - far; y < hz; y++) bg.set(x, y, BANK_FAR, K_BANK);
  }
  let hx = Math.floor(r() * 8);
  while (hx < W * 0.62) {
    const bw = 3 + Math.floor(r() * 6);
    const bh = 3 + Math.floor(r() * 5);
    bg.rect(hx, hz - bh, bw, bh, HOUSE[Math.floor(r() * 3)], K_BANK);
    if (bw > 4) bg.rect(hx + 1, hz - bh - 1, bw - 2, 1, BANK_FAR, K_BANK);
    hx += bw + 2 + Math.floor(r() * 10);
  }
  for (let x = 0; x < W; x++) {
    const near = Math.max(0, Math.round(n2(x / 5) * 5) - 2);
    for (let y = hz - near; y < hz; y++) bg.set(x, y, BANK, K_BANK);
  }
  // clumps of trees, each a rounded crown on a short trunk
  let tx = Math.floor(r() * 12);
  while (tx < W) {
    const cw = 3 + Math.floor(r() * 4);
    const chh = 2 + Math.floor(r() * 3);
    const base = hz - 1 - Math.floor(r() * 2);
    for (let j = 0; j < chh; j++) {
      const inset = j === 0 ? 1 : 0;
      bg.rect(tx + inset, base - chh - 1 + j, cw - inset * 2, 1, TREE, K_BANK);
    }
    bg.rect(tx + (cw >> 1), base - 1, 1, 2, TREE, K_BANK);
    tx += cw + 4 + Math.floor(r() * 14);
  }
  // the cantilever bridge on the right: two towers, a deck and a truss that curves up to each tower
  const L = Math.min(W * 0.62, Math.max(80, W * 0.5));
  const bx0 = Math.round(W - L * 0.86);
  const bx1 = Math.round(bx0 + L);
  const deck = hz - 2;
  const top = Math.max(6, hz - Math.round(Math.min(hz * 0.3, W * 0.16, 30)));
  const towers = [bx0 + L * 0.2, bx0 + L * 0.8].map(Math.round);
  bg.rect(bx0 - 6, deck, bx1 - bx0 + 12, 2, STEEL_D, K_BRIDGE);
  const chord = (x: number) => {
    const [a, b] = towers;
    if (x < a) return top + (deck - top) * ((a - x) / (a - bx0 + 6)) ** 1.5;
    if (x > b) return top + (deck - top) * ((x - b) / (bx1 + 6 - b)) ** 1.5;
    const m = (x - a) / (b - a);
    return top + (deck - top - 6) * Math.sin(Math.PI * m) * 0.62;
  };
  for (let x = bx0 - 6; x < bx1 + 6; x++) {
    const t = Math.round(chord(x));
    bg.rect(x, t, 1, 2, STEEL, K_BRIDGE);
    if (x % 4 === 0) bg.rect(x, t + 2, 1, deck - t - 2, STEEL, K_BRIDGE);
    // diagonals
    const k = ((x % 8) + 8) % 8;
    const yy = t + 2 + (deck - t - 2) * (k < 4 ? k / 4 : (8 - k) / 4);
    bg.set(x, Math.round(yy), STEEL, K_BRIDGE);
  }
  for (const tx of towers) {
    bg.rect(tx - 2, top - 1, 4, deck - top + 1, STEEL_D, K_BRIDGE);
    bg.rect(tx - 3, top - 2, 6, 1, STEEL_D, K_BRIDGE);
  }
  // water base
  bg.ramp(hz, gt, WATER);

  // reflection: the far bank, bridge and sun mirrored into the water, in water tones
  const refl = new Raster(W, H);
  refl.px.fill(0);
  for (let y = hz; y < gt; y++) {
    const sy = hz - 1 - Math.round((y - hz) * 1.15);
    if (sy < 0) continue;
    for (let x = 0; x < W; x++) {
      const k = bg.kind[sy * W + x];
      const fade = 1 - (y - hz) / Math.max(1, gt - hz);
      if ((k === K_BANK || k === K_BRIDGE) && fade * 1.2 > bayer(x, y))
        refl.set(x, y, REFL);
    }
  }
  // the sun's path on the water: a column of short light streaks
  const sunPath: Glint[] = [];
  for (let y = hz + 1; y < gt - 1; y += 2) {
    const spread = 2 + (y - hz) * 0.5;
    sunPath.push({
      x: g.sunX - spread / 2 + r() * spread * 0.4,
      y,
      len: Math.max(2, Math.round(spread * (0.3 + r() * 0.5))),
      phase: r() * 6.28,
      c: 1,
    });
  }

  // ghat steps in front, then the dissolving edge into the page
  const front = new Raster(W, H);
  front.px.fill(0);
  const steps = STONE.length;
  const sh = Math.max(2, Math.floor((ft - gt) / steps));
  for (let s = 0; s < steps; s++) {
    const y0 = gt + s * sh;
    const y1 = s === steps - 1 ? H : y0 + sh;
    for (let y = y0; y < y1; y++)
      for (let x = 0; x < W; x++) front.set(x, y, STONE[s]);
    for (let x = 0; x < W; x++) front.set(x, y0, STONE_TOP);
    for (let x = 0; x < W; x++) front.set(x, y0 + 1, STONE_EDGE);
    const off = (s * 7) % 13;
    for (let x = off; x < W; x += 19 + ((x * 7) % 5))
      front.rect(x, y0 + 2, 1, sh - 2, STONE_EDGE);
  }
  for (let x = 0; x < W; x++) if (x % 3 !== 1) front.set(x, gt - 1, FOAM);
  // dissolve: each column ends at its own height, then breaks up into the page through a dither
  const n3 = noise1(seed + 11);
  const span = Math.max(4, H - ft);
  for (let x = 0; x < W; x++) {
    const edge =
      ft + Math.round(n3(x / 3.5) * span * 0.55 + (r() < 0.2 ? r() * 3 : 0));
    for (let y = ft - 2; y < H; y++) {
      const t = (y - (ft - 2)) / Math.max(1, edge - (ft - 2) + 4);
      const keep = y < edge ? 1 - t * 0.55 : 0.45 - (y - edge) * 0.12;
      if (keep < bayer(x, y)) {
        const i = (y * W + x) * 4;
        front.px[i + 3] = 0;
      }
    }
  }
  return {
    bg: bg.canvas(),
    refl: refl.canvas(),
    front: front.canvas(),
    sunPath,
  };
}

function makeClouds(g: Geo, seed: number): Cloud[] {
  const r = rng(seed + 21);
  const out: Cloud[] = [];
  const span = g.W + 60;
  for (const far of [true, false]) {
    const n = Math.max(3, Math.round(g.W / (far ? 55 : 75)));
    for (let i = 0; i < n; i++) {
      const rows: [number, number][] = [];
      const k = far ? 2 + Math.floor(r() * 2) : 3 + Math.floor(r() * 3);
      const base = far ? 10 + r() * 16 : 16 + r() * 26;
      let off = 0;
      for (let j = 0; j < k; j++) {
        const mid = (k - 1) / 2;
        const len = Math.round(
          base * (1 - Math.abs(j - mid) / (k + 0.5)) + r() * 6,
        );
        off += Math.round((r() - 0.5) * 6);
        rows.push([off, Math.max(3, len)]);
      }
      out.push({
        x: (i / n) * span + r() * 20,
        y: Math.round(
          (far ? 0.12 + r() * 0.3 : 0.08 + r() * 0.5) * g.hz * (far ? 1 : 0.95),
        ),
        rows,
        far,
      });
    }
  }
  return out;
}

function makeBoats(g: Geo, seed: number): Boat[] {
  const r = rng(seed + 31);
  const n = Math.max(2, Math.round(g.W / 90));
  const depth = g.gt - g.hz;
  return Array.from({ length: n }, (_, i) => {
    const d = (i + 0.5 + r() * 0.4) / n; // 0 far .. 1 near
    return {
      x: r() * (g.W + 40),
      y: Math.round(g.hz + 3 + d * (depth - 7)),
      len: Math.round(7 + d * 9),
      speed: (0.6 + r() * 0.9) * (0.6 + d * 0.7) * (r() < 0.5 ? -1 : 1),
      sail: SAIL[i % SAIL.length],
      phase: r() * 6.28,
    };
  });
}

function makeGlints(g: Geo, seed: number): Glint[] {
  const r = rng(seed + 41);
  const n = Math.round((g.W * (g.gt - g.hz)) / 70);
  return Array.from({ length: n }, () => ({
    x: r() * g.W,
    y: g.hz + 1 + Math.floor(r() * (g.gt - g.hz - 2)),
    len: 2 + Math.floor(r() * 5),
    phase: r() * 6.28,
    c: r() < 0.7 ? 0 : 1,
  }));
}

const css = (c: RGB) => `rgb(${c[0]},${c[1]},${c[2]})`;

export function RiverSky({ seed = 11 }: { seed?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current;
    const host = cv?.parentElement;
    const ctx = cv?.getContext("2d");
    if (!cv || !host || !ctx) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let geo: Geo | null = null;
    let layers: ReturnType<typeof buildStatic> | null = null;
    let clouds: Cloud[] = [];
    let boats: Boat[] = [];
    let glints: Glint[] = [];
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
      const hz = Math.round(num("--sky-horizon", ch * 0.6) / P);
      const ft = H - Math.round(num("--sky-fade", 40) / P);
      const gt = ft - Math.round(num("--sky-ghat", 48) / P);
      geo = {
        W,
        H,
        hz,
        gt,
        ft,
        sunX: Math.round(W * num("--sky-sun-x", 0.78)),
        sunY: Math.round(hz * num("--sky-sun-y", 0.32)),
      };
      cv.width = W;
      cv.height = H;
      cv.style.width = `${W * P}px`;
      cv.style.height = `${H * P}px`;
      layers = buildStatic(geo, seed);
      clouds = makeClouds(geo, seed);
      boats = makeBoats(geo, seed);
      glints = makeGlints(geo, seed);
      draw(performance.now(), true);
    };

    const draw = (now: number, force = false) => {
      if (!geo || !layers) return;
      // ~20 frames a second is plenty for drifting pixels and keeps the work tiny
      if (!force && now - last < 50) return;
      last = now;
      const t = still.matches ? 0 : (now - t0) / 1000;
      const { W, H, hz, gt } = geo;
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(layers.bg, 0, 0);
      // clouds: far layer slow, near layer faster, both leftward, wrapping round
      const span = W + 80;
      for (const c of clouds) {
        const speed = c.far ? 0.9 : 1.8;
        const x = Math.round(((((c.x - t * speed) % span) + span) % span) - 60);
        c.rows.forEach(([off, len], j) => {
          if (!c.far) {
            ctx.fillStyle = css(CLOUD_SH);
            ctx.fillRect(x + off + 1, c.y + j + 1, len, 1);
          }
          ctx.fillStyle = css(c.far ? CLOUD_FAR : CLOUD);
          ctx.fillRect(x + off, c.y + j, len, 1);
        });
      }
      // two birds crossing slowly, wings up and down
      for (let b = 0; b < 2; b++) {
        const bx = Math.round(((t * (2.4 + b) + b * W * 0.45) % (W + 30)) - 15);
        const by = Math.round(
          hz * (0.22 + b * 0.12) + Math.sin(t * 0.7 + b) * 1.5,
        );
        const up = Math.floor(t * 3 + b) % 2 === 0;
        ctx.fillStyle = BIRD;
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
        ctx.drawImage(layers.refl, 0, y, W, 1, dx, y, W, 1);
      }
      // light on the water: streaks that come and go, and the sun's path
      for (const gl of glints) {
        const on = Math.sin(t * 1.3 + gl.phase);
        if (on < 0.2) continue;
        const x = Math.round((((gl.x - t * 0.8) % W) + W) % W);
        ctx.fillStyle = css(GLINT[gl.c]);
        ctx.fillRect(x, gl.y, on > 0.7 ? gl.len : Math.max(1, gl.len - 2), 1);
      }
      for (const sp of layers.sunPath) {
        const on = Math.sin(t * 2.1 + sp.phase);
        if (on < -0.3) continue;
        ctx.fillStyle = css(REFL_SUN);
        ctx.fillRect(
          Math.round(sp.x + Math.sin(t + sp.phase) * 1.2),
          sp.y,
          sp.len,
          1,
        );
      }
      // country boats: a dark hull with a raised bow, a sail, a broken reflection
      for (const b of boats) {
        const span2 = W + 40;
        const x = Math.round(
          ((((b.x + t * b.speed) % span2) + span2) % span2) - 20,
        );
        const bob = Math.sin(t * 1.1 + b.phase) > 0.35 ? 1 : 0;
        const y = b.y + bob;
        const dir = b.speed > 0 ? 1 : -1;
        const sailH = Math.round(b.len * 0.7);
        ctx.fillStyle = "rgba(40,80,110,0.35)";
        for (let k = 1; k <= 3; k++)
          if (k % 2) ctx.fillRect(x + 1, y + 1 + k, b.len - 2, 1);
        ctx.fillStyle = HULL;
        ctx.fillRect(x, y, b.len, 1);
        ctx.fillStyle = HULL_D;
        ctx.fillRect(x + 1, y + 1, b.len - 2, 1);
        ctx.fillStyle = HULL;
        ctx.fillRect(dir > 0 ? x + b.len : x - 1, y - 1, 1, 1);
        ctx.fillRect(dir > 0 ? x - 1 : x + b.len, y - 1, 1, 1);
        const mast = x + Math.round(b.len * 0.5);
        ctx.fillStyle = HULL_D;
        ctx.fillRect(mast, y - sailH - 1, 1, sailH + 1);
        ctx.fillStyle = b.sail;
        for (let k = 0; k < sailH; k++) {
          const w = Math.max(1, Math.round((k + 1) * 0.55));
          ctx.fillRect(dir > 0 ? mast + 1 : mast - w, y - sailH + k, w, 1);
        }
      }
      ctx.drawImage(layers.front, 0, 0);
      void H;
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
