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
import { useEffect, useRef, useState } from "react";
import { drawPlinths, type Plinth } from "./podium-art";
import {
  abgr,
  blendRamp,
  clamp,
  hexRGB,
  LEVELS,
  type Lv,
  lerp,
  lightAt,
  lightTextRatio,
  MAIN_R,
  noise1,
  rng,
  STONE_R,
  smooth,
} from "./sky-model";
import { PALETTES } from "./sky-palette";
import { CYCLE, type Phase, pinnedMoment, START } from "./sky-phase";

// the run game draws from the same light
export {
  clamp,
  DARKNESS,
  hexRGB,
  LEVELS,
  lerp,
  lightAt,
  MAIN_R,
  noise1,
  rng,
  STONE_R,
  smooth,
} from "./sky-model";

const LAMP = abgr(...hexRGB("#ffd98a"));
const LAMP_REFL = abgr(...hexRGB("#a8874f"));

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(
  (v) => (v + 0.5) / 16,
);
const TH = Float32Array.from(BAYER);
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
  /** the text block's top and bottom rows, in cells */
  textTop: number;
  textBottom: number;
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
  const gx = g.plinths.length
    ? Math.max(0, Math.min(...g.plinths.map((p) => p.x)) - 12)
    : Math.round(W * 0.55);
  const hash = (hx: number, hy: number) => {
    const v = Math.sin(hx * 127.1 + hy * 311.7 + seed) * 43758.5453;
    return v - Math.floor(v);
  };
  for (let s = 0; s < STEPS; s++) {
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

export function RiverSky({ seed = 11 }: { seed?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  // a scene that moves beside text needs a way to stop it (WCAG 2.2.2); the choice is remembered on this device
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  const controlRef = useRef<(() => void) | null>(null);
  useEffect(() => {
    try {
      if (localStorage.getItem("sky-paused") === "1") {
        pausedRef.current = true;
        setPaused(true);
      }
    } catch {}
  }, []);
  const toggle = () => {
    const next = !pausedRef.current;
    pausedRef.current = next;
    setPaused(next);
    try {
      localStorage.setItem("sky-paused", next ? "1" : "0");
    } catch {}
    if (!next) controlRef.current?.();
  };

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
    const rampMain = new Uint32Array(21);
    const rampStone = new Uint32Array(21);
    let gx1 = new Float32Array(0);
    let gx2 = new Float32Array(0);
    let hzx = new Float32Array(0);
    let ovr = new Uint32Array(0);
    let mist = new Float32Array(0);
    let img: ImageData | null = null;
    let out = new Uint32Array(0);
    let raf = 0;
    let visible = true;
    let last = 0;
    let dark = host.dataset.dark === "1";
    let firstFrame = true;
    let turnTimer = 0;
    // the scene's own clock: it only runs while the scene does, so coming back after scrolling away (or a pause)
    // picks up where it left off
    let acc = 0;
    let runFrom = -1;
    const clock = (now: number) => acc + (runFrom >= 0 ? now - runFrom : 0);
    let lastW = -1;
    let lastH = -1;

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
        textTop: text
          ? Math.floor((text.getBoundingClientRect().top - hr.top) / P)
          : 0,
        textBottom: text
          ? Math.ceil((text.getBoundingClientRect().bottom - hr.top) / P)
          : Math.round(hz * 0.6),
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
      mist = new Float32Array(W * H);
      img = new ImageData(W * P, H * P);
      out = new Uint32Array(img.data.buffer);
      host.dataset.drawn = "";
      draw(performance.now(), true);
    };

    const draw = (now: number, force = false) => {
      if (!geo || !S || !img) return;
      if (!force && now - last < 66) return;
      last = now;
      const t = still.matches ? 0 : clock(now) / 1000;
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
      const G = geo;
      const { kind, shade, tex, rows, edge } = S;

      const la = LEVELS[Lt.a];
      const lb = LEVELS[Lt.b];
      const LV = {} as Lv;
      for (const k of Object.keys(la) as (keyof Lv)[])
        LV[k] = la[k] + (lb[k] - la[k]) * Lt.f;
      blendRamp(MAIN_R[Lt.a], MAIN_R[Lt.b], Lt.f, rampMain);
      blendRamp(STONE_R[Lt.a], STONE_R[Lt.b], Lt.f, rampStone);
      // text and header: white when it reads better than ink over the sky actually behind the text (worst row for
      // each), with a margin either way so it never flickers. The first frame sets it with no fade; later turns get
      // data-turning for the length of the colour change, so the slow fade never slows the header's hover.
      const ratio = lightTextRatio(u);
      const nowDark = dark ? ratio > 0.88 : ratio > 1.14;
      if (nowDark !== dark || firstFrame) {
        if (nowDark !== dark && !firstFrame) {
          host.dataset.turning = "";
          window.clearTimeout(turnTimer);
          turnTimer = window.setTimeout(
            () => delete host.dataset.turning,
            1300,
          );
        }
        dark = nowDark;
        if (dark) host.dataset.dark = "1";
        else delete host.dataset.dark;
      }
      firstFrame = false;

      // where the light is
      const ox = W * (0.8 + 0.075 * Math.cos(Math.PI * Lt.p));
      const oy = hz - Math.sin(Math.PI * Lt.p) * arc * hz + 2;
      const el = Math.sin(Math.PI * Lt.p);
      // the disc: 4 cells across the radius on desktop, 3 on phones
      const sr = Math.max(3, Math.round(Math.min(hz * 0.032, 4)));
      // the glow on the horizon is strongest as the sun crosses it, at the point where it rises or sets
      const hazeX = Lt.moon ? W * (u < 0.75 ? 0.725 : 0.875) : ox;
      const haze = 1 - smooth(0.0, 0.42, Math.abs(Lt.s));

      // levels for this hour
      const skyTop = LV.skyTop;
      const skyLow = LV.skyLow;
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
      const waterTop = LV.waterTop;
      const waterLow = LV.waterLow;
      const reflDark = LV.refl;

      ovr.fill(0);
      mist.fill(0);
      // sky, with the glows
      const g1 = Lt.moon ? 1.6 * night : 4.5; // a tight bloom hugging the disc
      const g2 = Lt.moon ? 2.2 * night : 2.4 + 1.6 * (1 - el); // a wide soft one, larger as the sun gets low
      const r1 = sr * 1.7;
      const r2 = Lt.moon ? sr * 4.5 : sr * (5 + 3 * (1 - el));
      // the glows are gaussians, so each splits into a row factor and a column factor: one exp per row and per column
      const glowCap = LV.sun - 1.5;
      for (let x = 0; x < W; x++) {
        const dx = x - ox;
        gx1[x] = Math.exp(-(dx * dx) / (r1 * r1));
        gx2[x] = Math.exp(-(dx * dx) / (r2 * r2));
        const hx = (x - hazeX) / (W * 0.3);
        hzx[x] = Math.exp(-hx * hx);
      }
      for (let y = 0; y < hz; y++) {
        const base = lerp(skyTop, skyLow, (y / hz) ** LV.curve);
        const dy = y - oy;
        const a1 = g1 * Math.exp(-(dy * dy) / (r1 * r1));
        const a2 = g2 * Math.exp(-(dy * dy) / (r2 * r2));
        const hy = (hz - y) / (hz * 0.2);
        const a3 = haze * 4.5 * Math.exp(-hy * hy);
        const row = y * W;
        for (let x = 0; x < W; x++) {
          let v = base + tex[row + x] + a1 * gx1[x] + a2 * gx2[x] + a3 * hzx[x];
          // glows ease off under the sun's own level, so the sky never flattens to white: the disc stays brightest
          if (v > glowCap) v = glowCap + (v - glowCap) * 0.25;
          lum[row + x] = v;
        }
      }
      // stars
      for (const s of S.stars) {
        const a = smooth(s.th, s.th + 0.12, night);
        if (a <= 0 || Math.sin(t * 1.1 + s.ph) < -0.6) continue;
        lum[s.y * W + s.x] = Math.max(
          lum[s.y * W + s.x],
          (s.ph > 5 ? 17 : 11) + a * 3,
        );
      }
      // the sun or the moon
      // a full moon reads at this size where a crescent cut from a disc does not: a round disc with a brighter rim on
      // its lit side and a few darker maria
      const MARIA = [
        [-1, -1],
        [0, -1],
        [-2, 0],
        [-1, 0],
        [1, 1],
        [2, 1],
        [0, 2],
      ];
      for (let y = -sr; y <= sr; y++)
        for (let x = -sr; x <= sr; x++) {
          if (x * x + y * y > sr * sr + 1) continue;
          const cx = Math.round(ox + x);
          const cy = Math.round(oy + y);
          if (cx < 0 || cy < 0 || cx >= W || cy >= hz) continue;
          let v = Lt.moon ? 18.6 : LV.sun;
          if (Lt.moon) {
            if (MARIA.some(([mx, my]) => mx === x && my === y)) v = 17.4;
            else if (x * x + y * y >= (sr - 1) * (sr - 1) && x + y < 0)
              v = 19.8;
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
        c.strokes.forEach(([off, len], j) => {
          const y = c.y + j;
          if (y < 0 || y >= hz) return;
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
            // the bank and bridge darken the water below them, fading with depth (smooth, no checkerboard)
            if (sk !== SKY && sk !== WATER) v -= reflDark * fade * fade * 1.1;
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
        const s2 = b.xMax + 20 - b.len;
        const x = Math.round(((((b.x + t * b.speed) % s2) + s2) % s2) - 20);
        const y = b.y + (Math.sin(t * 1.1 + b.ph) > 0.35 ? 1 : 0);
        const dir = b.speed > 0 ? 1 : -1;
        const sailH = Math.round(b.len * 0.7);
        const sail = LV.sail;
        const put = (px: number, py: number, v: number) => {
          if (px < 0 || py < 0 || px >= W || py >= H) return;
          if (kind[py * W + px] === GHAT) return;
          lum[py * W + px] = v;
        };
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
              sail - (j === w - 1 ? 1 : 0),
            );
        }
        for (let k = 1; k < Math.min(sailH, 4); k += 2) {
          const ry = y + 3 + k;
          const rx = dir > 0 ? mast + 1 : mast - 1;
          if (ry < H) put(rx, ry, lum[ry * W + rx] + 1.6);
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
            Math.max(G.textBottom + 3, hz * (0.76 + k * 0.07)) +
              Math.sin(t * 0.7 + k) * 1.2,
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
        // only lights near the water throw a streak into it: a short, unbroken line that wavers with the river
        if (hz - l.y > 6 || l.x & 1) continue;
        const my = hz + (hz - 1 - l.y);
        // the whole streak sways together, so it reads as one reflection, not a slash
        const dx = Math.round(Math.sin(l.x * 0.7 + t * 1.3) * 0.8);
        for (let k = 0; k < 3; k++) {
          const y = my + k;
          if (y <= hz || y >= gt) continue;
          const i = y * W + l.x + dx;
          if (kind[i] !== GHAT) ovr[i] = LAMP_REFL;
        }
      }
      // the mist: the bottom fades up into the page's white along a broad, uneven edge
      for (let x = 0; x < W; x++) {
        const e = edge[x];
        for (let y = geo.ft - 1; y < H; y++) {
          if (y < 0) continue;
          const i = y * W + x;
          const k = smooth(geo.ft - 1, e, y) ** 1.2;
          mist[i] = k;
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
          const R = kind[i] === GHAT ? rampStone : rampMain;
          let cLo = o || R[lo];
          let cHi = f > 0.03 && lo < 20 ? R[lo + 1] : cLo;
          const m = mist[i];
          if (m > 0) {
            cLo = toWhite(cLo, m);
            cHi = toWhite(cHi, m);
          }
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

    const running = () =>
      visible && !document.hidden && !still.matches && !pausedRef.current;
    const loop = (now: number) => {
      draw(now);
      if (running()) raf = requestAnimationFrame(loop);
      else {
        raf = 0;
        if (runFrom >= 0) acc += now - runFrom;
        runFrom = -1;
      }
    };
    const start = () => {
      if (!raf && running()) {
        if (runFrom < 0) runFrom = performance.now();
        raf = requestAnimationFrame(loop);
      }
    };
    controlRef.current = start;

    // the observer's first callback builds the scene; later ones only when the size really changed
    const ro = new ResizeObserver(() => {
      if (host.clientWidth === lastW && host.clientHeight === lastH) return;
      lastW = host.clientWidth;
      lastH = host.clientHeight;
      layout();
      start();
    });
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
      window.clearTimeout(turnTimer);
      controlRef.current = null;
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      still.removeEventListener("change", onMotion);
    };
  }, [seed]);

  return (
    <>
      <canvas ref={ref} className="px-sky-cv" aria-hidden />
      <button
        type="button"
        className="px-sky-pause"
        aria-pressed={paused}
        aria-label="Pause the river"
        onClick={toggle}
      >
        {paused ? "Play" : "Pause"}
      </button>
    </>
  );
}
