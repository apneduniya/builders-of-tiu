"use client";

// The board's hero scene: the Hooghly at Kolkata, full width behind the header and the hero, drawn the way boat.dev draws
// its lake. Every cell of the scene (one cell = --sky-px CSS px) gets a brightness level on ONE colour ramp, 21 blues
// from deep navy to the page's white; the level is a float, and each cell is filled with a fine 1px ordered dither
// between the two nearest shades. So gradients, glows and mist come out soft and printed, while shapes keep the cell grid.
// The only colours off the ramp are the lights after dark and the podium's brick (podium-art.ts).
//
// What is in a cell is laid out once per size (sky, the far bank's towers, houses and trees, the cantilever bridge, the
// river, the ghat under the podium). Each frame computes the levels from the light: a day turns in a loop (sky-phase.ts),
// the sun rises in the bridge's middle span, arcs up and sets through its truss, then the moon. The sky darkens and
// brightens, a wide glow lies on the horizon when the sun is low, the river runs in long horizontal strokes that drift
// and break the reflections, clouds are long bands, stars and windows come on one by one. The bottom of the scene is a
// mist that fades up to the page's white with a broad, uneven edge.
//
// About 20 frames a second on its own layer; it pauses off screen and in a hidden tab, and under reduced motion one still
// daytime frame is drawn. The host gets data-drawn once painted and data-dark after dark.
import { useEffect, useRef } from "react";
import { drawPlinths, type Plinth } from "./podium-art";
import { PALETTES } from "./sky-palette";
import { CYCLE, type Phase, pinnedMoment, START } from "./sky-phase";

// ---- the ramp: 21 blues, 0 darkest .. 20 the page's white ----
const ANCHORS: [number, string][] = [
  [0, "#050a24"],
  [3, "#101a55"],
  [6, "#1c2e8c"],
  [9, "#2e45b2"],
  [12, "#566dcc"],
  [15, "#93a5e3"],
  [18, "#d3dbf6"],
  [20, "#ffffff"],
];
const hexRGB = (h: string): [number, number, number] => [
  Number.parseInt(h.slice(1, 3), 16),
  Number.parseInt(h.slice(3, 5), 16),
  Number.parseInt(h.slice(5, 7), 16),
];
const abgr = (r: number, g: number, b: number) =>
  (0xff000000 | (b << 16) | (g << 8) | r) >>> 0;
const RAMP = (() => {
  const out = new Uint32Array(21);
  for (let i = 0; i <= 20; i++) {
    let k = 0;
    while (k < ANCHORS.length - 2 && i > ANCHORS[k + 1][0]) k++;
    const [i0, c0] = ANCHORS[k];
    const [i1, c1] = ANCHORS[k + 1];
    const f = (i - i0) / (i1 - i0);
    const a = hexRGB(c0);
    const b = hexRGB(c1);
    out[i] = abgr(
      Math.round(a[0] + (b[0] - a[0]) * f),
      Math.round(a[1] + (b[1] - a[1]) * f),
      Math.round(a[2] + (b[2] - a[2]) * f),
    );
  }
  return out;
})();
const LAMP = abgr(...hexRGB("#ffd98a"));
const LAMP_REFL = abgr(...hexRGB("#c9a160"));

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(
  (v) => (v + 0.5) / 16,
);
const bayer = (x: number, y: number) => BAYER[(y & 3) * 4 + (x & 3)];
const TH = Float32Array.from(BAYER);
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (e0: number, e1: number, v: number) => {
  const t = clamp((v - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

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

// what a cell holds
const SKY = 0;
const TOWER = 1; // far towers, faint
const HOUSE = 2;
const TREE = 3;
const BANK = 4;
const STEEL = 5;
const STEEL_D = 6;
const WATER = 7;
const GHAT = 8;

type Geo = {
  W: number;
  H: number;
  P: number;
  hz: number;
  gt: number;
  ft: number;
  textW: number;
  arc: number;
  plinths: Plinth[];
  top: number;
};
type Light = { x: number; y: number; th: number; blink: boolean };

// ---- layout: what is where, once per size ----
function buildScene(g: Geo, seed: number) {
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
    lights.push({ x, y, th: th ?? 0.3 + lr() * 0.55, blink: lr() < 0.08 });

  // the bridge's span decides where the bank's buildings stop
  const L = Math.max(90, W * 0.56);
  const bx0 = Math.round(W - L * 0.9);
  const bx1 = Math.round(bx0 + L);

  // far towers, faint
  let x = Math.floor(r() * 10);
  while (x < Math.min(W, bx0 + 20)) {
    const w = 3 + Math.floor(r() * 4);
    const h = 7 + Math.floor(r() * Math.min(14, hz * 0.18));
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
  const gx = g.plinths.length
    ? Math.max(0, Math.min(...g.plinths.map((p) => p.x)) - 12)
    : Math.round(W * 0.55);
  const hash = (hx: number, hy: number) => {
    const v = Math.sin(hx * 127.1 + hy * 311.7 + seed) * 43758.5453;
    return v - Math.floor(v);
  };
  for (let s = 0; s < STEPS; s++) {
    const y0 = gt + s * sh;
    const y1 = s === STEPS - 1 ? H : y0 + sh;
    const xs = Math.max(0, gx - s * 4);
    for (let y = y0; y < y1; y++)
      for (let cx = xs; cx < W; cx++) {
        let v = -s * 0.5; // further steps sit a little lower in the light
        if (y === y0)
          v += 1.6; // the lit tread
        else if (y === y0 + 1) v += 0.6;
        else if (y === y1 - 1 && s < STEPS - 1) v -= 1.2; // shadow under the next lip
        const h = hash(cx, y);
        if (h < 0.06) v -= 0.6;
        else if (h > 0.96) v += 0.5;
        if (s === 0 && y - y0 < 3) v -= 1.6 - (y - y0) * 0.5; // wet stone at the waterline
        if (cx === xs && xs > 0) v -= 0.9;
        set(cx, y, GHAT, v);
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
      n: noise1(seed + 200 + i),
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
    edge[cx] = ft - 1 + en(cx / 14) * (H - ft) * 0.7 + en2(cx / 4) * 1.5;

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
  for (let i = 0; i < Math.round((W * hz) / 170); i++) {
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
  const depth = gt - hz;
  const boats = Array.from({ length: nb }, (_, i) => {
    const d = (i + 0.5 + br() * 0.4) / nb;
    return {
      x: br() * (W + 40),
      y: Math.round(hz + 3 + d * (depth - 7)),
      len: Math.round(7 + d * 9),
      speed: (0.6 + br() * 0.9) * (0.6 + d * 0.7) * (br() < 0.5 ? -1 : 1),
      ph: br() * 6.28,
    };
  });

  // the podium's brick, in each keyframe's light, on a clear layer over the scene
  const plinthLayers = {} as Record<Phase, HTMLCanvasElement>;
  for (const ph of ["dawn", "day", "dusk", "night"] as Phase[]) {
    const img = new ImageData(W, H);
    const px = img.data;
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
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    c.getContext("2d")?.putImageData(img, 0, 0);
    plinthLayers[ph] = c;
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

// ---- the light at time u (0 sunrise, 0.25 noon, 0.5 sunset, 0.75 midnight) ----
function lightAt(u: number) {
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
    let S: ReturnType<typeof buildScene> | null = null;
    let lum = new Float32Array(0);
    let gx1 = new Float32Array(0);
    let gx2 = new Float32Array(0);
    let hzx = new Float32Array(0);
    let ovr = new Uint32Array(0);
    let img: ImageData | null = null;
    let out = new Uint32Array(0);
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
      const P = Math.round(num("--sky-px", 4));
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
      const sh = Math.max(2, Math.floor((ft - gt) / 4));
      const plinths: Plinth[] = [];
      for (const el of host.querySelectorAll<HTMLElement>(".px-figs .blk")) {
        const b = el.getBoundingClientRect();
        if (!b.width) continue;
        const x = Math.round((b.left - hr.left) / P);
        const w = Math.round((b.right - hr.left) / P) - x;
        const h = Math.round(b.height / P);
        let foot = Math.round((b.bottom - hr.top) / P);
        const k = Math.round((foot - gt) / sh);
        if (k >= 0 && k < 4) foot = gt + k * sh;
        const place = Number(el.closest("li")?.dataset.place) || 0;
        plinths.push({ x, y: foot - h, w, h, place });
      }
      geo = {
        W,
        H,
        P,
        hz,
        gt,
        ft,
        textW,
        arc: num("--sky-arc", 0.72),
        plinths,
        top: Math.ceil(num("--hdr", 72) / P) + 1,
      };
      cv.width = W * P;
      cv.height = H * P;
      cv.style.width = `${W * P}px`;
      cv.style.height = `${H * P}px`;
      ctx.imageSmoothingEnabled = false;
      S = buildScene(geo, seed);
      lum = new Float32Array(W * H);
      gx1 = new Float32Array(W);
      gx2 = new Float32Array(W);
      hzx = new Float32Array(W);
      ovr = new Uint32Array(W * H);
      img = new ImageData(W * P, H * P);
      out = new Uint32Array(img.data.buffer);
      host.dataset.drawn = "";
      draw(performance.now(), true);
    };

    const draw = (now: number, force = false) => {
      if (!geo || !S || !img) return;
      if (!force && now - last < 66) return;
      last = now;
      const t = still.matches ? 0 : (now - t0) / 1000;
      const u =
        pinned !== null
          ? pinned
          : still.matches
            ? 0.3
            : (START + t / CYCLE) % 1;
      const Lt = lightAt(u);
      const d = Lt.day;
      const night = 1 - d;
      const { W, H, P, hz, gt, arc } = geo;
      const { kind, shade, tex, rows, edge } = S;

      const nowDark = dark ? night > 0.42 : night > 0.58;
      if (nowDark !== dark) {
        dark = nowDark;
        if (dark) host.dataset.dark = "1";
        else delete host.dataset.dark;
      }

      // where the light is
      const ox = W * (0.8 + 0.075 * Math.cos(Math.PI * Lt.p));
      const oy = hz - Math.sin(Math.PI * Lt.p) * arc * hz + 2;
      const el = Math.sin(Math.PI * Lt.p);
      const sr = Math.max(3, Math.round(Math.min(hz * 0.045, 6)));
      // the glow on the horizon is strongest as the sun crosses it, at the point where it rises or sets
      const hazeX = Lt.moon ? W * (u < 0.75 ? 0.725 : 0.875) : ox;
      const haze = 1 - smooth(0.0, 0.42, Math.abs(Lt.s));

      // levels for this hour
      const skyTop = lerp(1.0, 7.2, d);
      const skyLow = lerp(3.8, 13.6, d);
      const lvl = [
        0, // sky (computed)
        lerp(2.4, 10.2, d), // far towers
        lerp(1.4, 8.4, d), // houses
        lerp(1.1, 7.4, d), // trees
        lerp(1.0, 7.0, d), // bank line
        lerp(0.9, 7.0, d), // steel
        lerp(0.5, 6.0, d), // steel, dark
        0, // water (computed)
        lerp(3.4, 15.2, d), // ghat
      ];
      const waterTop = lerp(3.2, 12.2, d);
      const waterLow = lerp(2.0, 8.8, d);
      const reflDark = lerp(1.2, 2.6, d);

      ovr.fill(0);
      // sky, with the glows
      const g1 = Lt.moon ? 0 : 8.5; // the sun's core bloom
      const g2 = Lt.moon ? 3.2 * night : 3.6 + 2.5 * (1 - el); // the wide bloom
      const r1 = sr * 2.6;
      const r2 = Lt.moon ? sr * 6 : sr * (8 + 6 * (1 - el));
      // the glows are gaussians, so each splits into a row factor and a column factor: one exp per row and per column
      for (let x = 0; x < W; x++) {
        const dx = x - ox;
        gx1[x] = Math.exp(-(dx * dx) / (r1 * r1));
        gx2[x] = Math.exp(-(dx * dx) / (r2 * r2));
        const hx = (x - hazeX) / (W * 0.4);
        hzx[x] = Math.exp(-hx * hx);
      }
      for (let y = 0; y < hz; y++) {
        const base = lerp(skyTop, skyLow, (y / hz) ** 1.3);
        const dy = y - oy;
        const a1 = g1 * Math.exp(-(dy * dy) / (r1 * r1));
        const a2 = g2 * Math.exp(-(dy * dy) / (r2 * r2));
        const hy = (hz - y) / (hz * 0.32);
        const a3 = haze * 4.5 * Math.exp(-hy * hy);
        const row = y * W;
        for (let x = 0; x < W; x++)
          lum[row + x] =
            base + tex[row + x] + a1 * gx1[x] + a2 * gx2[x] + a3 * hzx[x];
      }
      // stars
      for (const s of S.stars) {
        const a = smooth(s.th, s.th + 0.12, night);
        if (a <= 0 || Math.sin(t * 1.1 + s.ph) < -0.6) continue;
        lum[s.y * W + s.x] = Math.max(lum[s.y * W + s.x], 13 + a * 7);
      }
      // the sun or the moon
      for (let y = -sr; y <= sr; y++)
        for (let x = -sr; x <= sr; x++) {
          if (x * x + y * y > sr * sr) continue;
          if (Lt.moon && Math.hypot(x - sr * 0.55, y + sr * 0.35) < sr * 0.92)
            continue;
          const cx = Math.round(ox + x);
          const cy = Math.round(oy + y);
          if (cx < 0 || cy < 0 || cx >= W || cy >= hz) continue;
          lum[cy * W + cx] = Lt.moon ? 18.5 : 20;
        }
      // clouds: long bands drifting left, a lit top stroke and a shaded underside
      const span = W + 80;
      for (const c of S.clouds) {
        const cx0 = Math.round(
          ((((c.x - t * c.speed) % span) + span) % span) - 60,
        );
        const boost = c.boost * lerp(0.45, 1, d);
        c.strokes.forEach(([off, len], j) => {
          const y = c.y + j;
          if (y < 0 || y >= hz) return;
          const under = j === c.strokes.length - 1;
          for (let k = 0; k < len; k++) {
            const x = cx0 + off + k;
            if (x < 0 || x >= W) continue;
            // tapered ends
            const end = Math.min(k, len - 1 - k);
            const b =
              boost * (end < 2 ? 0.55 : 1) * (under ? 0.7 : j === 0 ? 1.15 : 1);
            lum[y * W + x] += b;
          }
        });
      }
      // the bank and the bridge, in front of the sky
      for (let y = 0; y < hz; y++)
        for (let x = 0; x < W; x++) {
          const i = y * W + x;
          const k = kind[i];
          if (k !== SKY) lum[i] = lvl[k] + shade[i] * lerp(0.6, 1, d);
        }
      // the river: a gradient of long drifting strokes, with the bank and bridge broken in it
      for (let y = hz; y < H; y++) {
        const ry = rows[y - hz];
        const depth = (y - hz) / Math.max(1, gt - hz);
        const base = lerp(waterTop, waterLow, clamp(depth) ** 0.8);
        const dx = Math.round(
          Math.sin(y * 0.9 + t * 1.7) * (0.6 + depth * 1.6),
        );
        const sy = hz - 1 - Math.round((y - hz) * 1.1);
        const fade = 1 - clamp(depth);
        for (let x = 0; x < W; x++) {
          const i = y * W + x;
          if (kind[i] === GHAT) {
            lum[i] = lvl[GHAT] + shade[i] * lerp(0.7, 1, d);
            continue;
          }
          let v =
            base + (ry.n((x + t * ry.speed) / ry.len) - 0.5) * ry.amp * 1.6;
          if (sy >= 0) {
            const sk = kind[sy * W + clamp(x + dx, 0, W - 1)];
            if (sk !== SKY && sk !== WATER && fade * fade * 0.95 > bayer(x, y))
              v -= reflDark * fade;
          }
          // the sky's glow and the haze lie on the water too
          if (haze > 0) v += haze * 3 * hzx[x] * fade;
          lum[i] = v;
        }
      }
      // the light's path on the water: brighter strokes under the sun or moon
      if (oy < hz) {
        const k = Lt.moon ? 4.2 * night : 3 + 4 * (1 - el);
        for (let y = hz + 1; y < gt; y++) {
          const spread = 2 + (y - hz) * 0.6;
          const ry = rows[y - hz];
          for (let x = Math.floor(ox - spread); x <= ox + spread; x++) {
            if (x < 0 || x >= W) continue;
            const i = y * W + x;
            if (kind[i] === GHAT) continue;
            const w = ry.n((x + t * ry.speed * 1.5) / 5);
            if (w > 0.5)
              lum[i] +=
                k * (w - 0.5) * 2 * (1 - Math.abs(x - ox) / (spread + 1));
          }
        }
      }
      // waves lapping along the ghat
      for (let x = S.gx; x < W; x++) {
        const w = Math.sin(x * 0.31 + t * 1.4) + Math.sin(x * 0.11 - t * 0.8);
        if (w > 1.05) lum[(gt - 1) * W + x] += 3;
      }
      // country boats: a dark hull, a light sail, a broken reflection
      for (const b of S.boats) {
        const s2 = W + 40;
        const x = Math.round(((((b.x + t * b.speed) % s2) + s2) % s2) - 20);
        const y = b.y + (Math.sin(t * 1.1 + b.ph) > 0.35 ? 1 : 0);
        const dir = b.speed > 0 ? 1 : -1;
        const sailH = Math.round(b.len * 0.7);
        const sail = lerp(7.5, 19, d);
        const put = (px: number, py: number, v: number) => {
          if (px < 0 || py < 0 || px >= W || py >= H) return;
          if (kind[py * W + px] === GHAT) return;
          lum[py * W + px] = v;
        };
        for (let k = 0; k < b.len; k++) {
          put(x + k, y, 1.2);
          if (k > 0 && k < b.len - 1) put(x + k, y + 1, 0.6);
          if (k > 1 && k < b.len - 2 && k & 1)
            put(x + k, y + 3, lum[(y + 3) * W + x + k] - 1.5);
        }
        put(dir > 0 ? x + b.len : x - 1, y - 1, 1.2);
        put(dir > 0 ? x - 1 : x + b.len, y - 1, 1.2);
        const mast = x + Math.round(b.len * 0.5);
        for (let k = 0; k <= sailH; k++) put(mast, y - k - 1, 1);
        for (let k = 0; k < sailH; k++) {
          const w = Math.max(1, Math.round((k + 1) * 0.55));
          for (let j = 0; j < w; j++)
            put(
              dir > 0 ? mast + 1 + j : mast - w + j,
              y - sailH + k,
              sail - (j === w - 1 ? 1 : 0),
            );
        }
        if (night > 0.5) {
          ovr[(y - 1) * W + (dir > 0 ? x + b.len - 1 : x)] = LAMP;
        }
      }
      // birds by day
      if (d > 0.5)
        for (let k = 0; k < 2; k++) {
          const bx = Math.round(
            ((t * (2.4 + k) + k * W * 0.45) % (W + 30)) - 15,
          );
          const by = Math.round(
            hz * (0.22 + k * 0.12) + Math.sin(t * 0.7 + k) * 1.5,
          );
          const up = Math.floor(t * 3 + k) % 2 === 0;
          for (const [px, py] of [
            [bx + 1, by],
            [bx, by + (up ? -1 : 0)],
            [bx + 2, by + (up ? -1 : 0)],
          ])
            if (px >= 0 && px < W && py >= 0 && py < hz) lum[py * W + px] = 2;
        }
      // lights after dark, each at its own darkness, and their streaks in the river
      for (const l of S.lights) {
        if (night < l.th) continue;
        if (l.blink && Math.sin(t * 0.4 + l.x) > 0.7) continue;
        ovr[l.y * W + l.x] = LAMP;
        const my = hz + (hz - 1 - l.y);
        const len = 2 + Math.round((hz - l.y) * 0.3);
        for (let k = 0; k < len; k += 2) {
          const y = my + k - (len >> 1);
          if (y <= hz || y >= gt) continue;
          const dx = Math.round(Math.sin(y * 0.9 + t * 1.7) * 1.2);
          const i = y * W + l.x + dx;
          if (kind[i] !== GHAT) ovr[i] = LAMP_REFL;
        }
      }
      // the mist: the bottom fades up into the page's white along a broad, uneven edge
      for (let x = 0; x < W; x++) {
        const e = edge[x];
        for (let y = Math.floor(e - 12); y < H; y++) {
          if (y < 0) continue;
          const i = y * W + x;
          const k = smooth(e - 12, e + 1, y) ** 1.3;
          lum[i] = lerp(lum[i], 20, k);
          if (k > 0.35) ovr[i] = 0;
        }
      }

      // paint: each cell is P x P pixels dithered between its two nearest shades (a 4 x 4 ordered pattern on the page's
      // own pixel grid, so neighbouring cells line up)
      const CW = W * P;
      for (let y = 0; y < H; y++) {
        const py0 = y * P;
        for (let x = 0; x < W; x++) {
          const i = y * W + x;
          const px0 = x * P;
          const o = ovr[i];
          let v = lum[i];
          v = v < 0 ? 0 : v > 20 ? 20 : v;
          const lo = v | 0;
          const f = o ? 0 : v - lo;
          const cLo = o || RAMP[lo];
          const cHi = f > 0.03 && lo < 20 ? RAMP[lo + 1] : cLo;
          if (P === 4) {
            // whole cells start on the 4 x 4 grid, so the thresholds are TH in order
            let r = py0 * CW + px0;
            for (let sy = 0; sy < 4; sy++, r += CW) {
              const tb = sy << 2;
              out[r] = f > TH[tb] ? cHi : cLo;
              out[r + 1] = f > TH[tb + 1] ? cHi : cLo;
              out[r + 2] = f > TH[tb + 2] ? cHi : cLo;
              out[r + 3] = f > TH[tb + 3] ? cHi : cLo;
            }
          } else {
            for (let sy = 0; sy < P; sy++) {
              const r = (py0 + sy) * CW + px0;
              const tb = ((py0 + sy) & 3) << 2;
              for (let sx = 0; sx < P; sx++)
                out[r + sx] = f > TH[tb | ((px0 + sx) & 3)] ? cHi : cLo;
            }
          }
        }
      }
      ctx.putImageData(img, 0, 0);
      // the podium's brick, crossfaded between the two nearest keyframes of light
      ctx.globalAlpha = 1;
      ctx.drawImage(S.plinthLayers[Lt.a], 0, 0, W * P, H * P);
      if (Lt.f > 0) {
        ctx.globalAlpha = Lt.f;
        ctx.drawImage(S.plinthLayers[Lt.b], 0, 0, W * P, H * P);
        ctx.globalAlpha = 1;
      }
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
