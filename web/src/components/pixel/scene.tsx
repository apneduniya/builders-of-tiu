"use client";

// Flat pixel scenes drawn into a small canvas and scaled up with pixelated rendering (no image files).
// Drawn once on mount; nothing animates.
import { useEffect, useRef } from "react";

type Ctx = CanvasRenderingContext2D;
// Draws a flat pixel scene into a low-res canvas; CSS scales it up with pixelated rendering.
function rng(seed: number) {
  let s = seed;
  return () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function px(ctx: Ctx, x: number, y: number, w: number, h: number, c: string) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}
function cloud(
  ctx: Ctx,
  x: number,
  y: number,
  s: number,
  c: string,
  sh: string,
) {
  // chunky pixel cloud
  const blobs = [
    [0, 6, 10 * s, 4 * s],
    [3 * s, 3 * s, 7 * s, 7 * s],
    [8 * s, 1 * s, 8 * s, 9 * s],
    [14 * s, 4 * s, 7 * s, 6 * s],
  ];
  blobs.forEach(([bx, by, bw, bh]: number[]) => {
    px(ctx, x + bx, y + by + 1, bw, bh, sh);
  });
  blobs.forEach(([bx, by, bw, bh]: number[]) => {
    px(ctx, x + bx, y + by, bw, bh - 1, c);
    px(ctx, x + bx + 1, y + by - 1, bw - 2, 1, c);
  });
}
function river(
  cv: HTMLCanvasElement,
  opt: { seed?: number; bridge?: boolean } = {},
) {
  const W = cv.width,
    H = cv.height,
    ctx = cv.getContext("2d") as Ctx,
    R = rng(opt.seed || 7);
  const sky = ["#29a9f2", "#45b7f5", "#68c6f8", "#8fd6fb", "#b6e6fd"];
  const band = (H * 0.62) / sky.length;
  for (const [i, c] of sky.entries()) px(ctx, 0, i * band, W, band + 1, c);
  [
    [0.06, 0.12, 1.3],
    [0.76, 0.15, 1.4],
    [0.36, 0.26, 1],
    [0.84, 0.3, 1.1],
    [0.2, 0.4, 0.8],
  ].forEach(([fx, fy, s]: number[]) => {
    cloud(ctx, W * fx, H * fy, s, "#ffffff", "#d7effd");
  });
  const horizon = H * 0.62;
  // far bank: trees + low buildings
  for (let x = 0; x < W; x += 1) {
    const h = 3 + Math.floor(R() * 3) + ((Math.sin(x / 9) * 1.5) | 0);
    px(ctx, x, horizon - h, 1, h, x % 17 < 9 ? "#2e9e5b" : "#38b36a");
  }
  for (let i = 0; i < 14; i++) {
    const bx = R() * W * 0.55,
      bw = 4 + R() * 7,
      bh = 4 + R() * 6;
    px(
      ctx,
      bx,
      horizon - bh,
      bw,
      bh,
      ["#f3d9b1", "#e9b98a", "#f6efe3", "#d9a679"][i % 4],
    );
    px(ctx, bx + 1, horizon - bh + 2, 1, 1, "#8a6a4a");
  }
  // water
  const water = ["#1b8fd6", "#1f9de0", "#25aae8", "#2bb6ee"];
  const wb = (H - horizon) / water.length;
  for (const [i, c] of water.entries())
    px(ctx, 0, horizon + i * wb, W, wb + 1, c);
  for (let i = 0; i < 70; i++) {
    const y = horizon + 3 + R() * (H - horizon - 4),
      x = R() * W,
      w = 2 + R() * 6;
    px(ctx, x, y, w, 1, R() < 0.5 ? "#7fd3f7" : "#b9e8fb");
  }
  if (opt.bridge ?? !(cv.clientWidth && cv.clientWidth < 500)) {
    // cantilever bridge (Howrah-like) on the right
    const bx0 = W * 0.58,
      bx1 = W * 1.02,
      deck = horizon + 2,
      top = horizon - 30,
      steel = "#5b6b7a",
      dark = "#3d4a56";
    px(ctx, bx0 - 8, deck, bx1 - bx0 + 16, 3, dark);
    const towers: number[] = [
      bx0 + (bx1 - bx0) * 0.18,
      bx0 + (bx1 - bx0) * 0.82,
    ];
    towers.forEach((tx: number) => {
      px(ctx, tx - 2, top, 4, deck - top + 10, dark);
      px(ctx, tx - 4, deck + 3, 8, 8, "#c9c2b4");
    });
    // top chord: curve from bank up to tower and dip in the middle
    for (let x = bx0 - 8; x < bx1 + 8; x++) {
      let t: number;
      const [a, b] = towers;
      if (x < a) t = top + (deck - top) * ((a - x) / (a - bx0 + 8)) ** 1.4;
      else if (x > b) t = top + (deck - top) * ((x - b) / (bx1 + 8 - b)) ** 1.4;
      else {
        const m = (x - a) / (b - a);
        t = top + (deck - top - 8) * Math.sin(Math.PI * m) * 0.55;
      }
      px(ctx, x, t, 1, 2, steel);
      if ((x | 0) % 6 === 0) {
        for (let y = t + 2; y < deck; y++) px(ctx, x, y, 1, 1, steel);
      }
      if ((x | 0) % 6 < 6) {
        const k = (x | 0) % 12;
        const yy = t + 2 + (deck - t - 2) * (k < 6 ? k / 6 : (12 - k) / 6);
        px(ctx, x, yy, 1, 1, steel);
      }
    }
  }
  // boats with sails
  (
    [
      [0.12, 0.84, "#ffffff", "#ff5c9d"],
      [0.3, 0.74, "#ffd84a", "#ffffff"],
      [0.46, 0.9, "#ffffff", "#ff7d1f"],
    ] as [number, number, string, string][]
  ).forEach(([fx, fy, s1, s2]) => {
    const x = W * fx,
      y = H * fy;
    px(ctx, x, y, 16, 3, "#8a4b2a");
    px(ctx, x + 2, y + 3, 12, 1, "#6b3820");
    for (let i = 0; i < 12; i++) {
      px(ctx, x + 7 - i * 0.5, y - 1 - i, i * 0.5 + 1, 1, s1);
    }
    for (let i = 0; i < 9; i++) {
      px(ctx, x + 8, y - 1 - i, 1 + i * 0.45, 1, s2);
    }
    px(ctx, x + 7, y - 13, 1, 13, "#5a3a24");
    px(ctx, x - 2, y + 4, 20, 1, "#7fd3f7");
  });
}
function hills(cv: HTMLCanvasElement, opt: { seed?: number } = {}) {
  const W = cv.width,
    H = cv.height,
    ctx = cv.getContext("2d") as Ctx,
    R = rng(opt.seed || 3);
  const sky = [
    "#29a9f2",
    "#40b4f4",
    "#5fc2f7",
    "#86d2fa",
    "#ade2fc",
    "#cdeefd",
  ];
  const band = H / sky.length;
  for (const [i, c] of sky.entries()) px(ctx, 0, i * band, W, band + 1, c);
  [
    [0.08, 0.1, 1.4],
    [0.83, 0.1, 1.1],
    [0.45, 0.18, 0.9],
    [0.9, 0.22, 1],
  ].forEach(([fx, fy, s]: number[]) => {
    cloud(ctx, W * fx, H * fy, s, "#ffffff", "#d7effd");
  });
  const layers = [
    ["#7ccf6b", 0.55, 0.06, 22],
    ["#4fb85a", 0.66, 0.05, 30],
    ["#2f9e4d", 0.78, 0.04, 40],
    ["#23863f", 0.9, 0.03, 55],
  ] as [string, number, number, number][];
  layers.forEach(([c, base, amp, per], li) => {
    for (let x = 0; x < W; x++) {
      const y =
        H * base -
        Math.round(
          H *
            amp *
            (Math.sin(x / per + li * 2) +
              Math.sin(x / (per * 0.37) + li) * 0.4),
        );
      px(ctx, x, y, 1, H - y, c);
      if (x % 5 === 0 && R() < 0.5) px(ctx, x, y - 1, 1, 1, c);
    }
  });
  // pixel trees and a small house on the hills
  function tree(x: number, y: number, s: number) {
    px(ctx, x + 2 * s, y + 5 * s, 1 * s, 3 * s, "#6b3e22");
    px(ctx, x, y + 2 * s, 5 * s, 3 * s, "#1f7a3a");
    px(ctx, x + 1 * s, y, 3 * s, 5 * s, "#1f7a3a");
    px(ctx, x + 1 * s, y + 1 * s, 2 * s, 1 * s, "#2f9e4d");
  }
  [
    [0.12, 0.62, 2],
    [0.18, 0.66, 2],
    [0.74, 0.6, 2],
    [0.8, 0.64, 3],
    [0.88, 0.7, 2],
    [0.3, 0.78, 3],
    [0.55, 0.82, 2],
  ].forEach(([fx, fy, s]: number[]) => {
    tree(W * fx, H * fy, s);
  });
  const hx = W * 0.62,
    hy = H * 0.66;
  px(ctx, hx, hy, 14, 8, "#f6efe3");
  px(ctx, hx - 1, hy - 3, 16, 3, "#ef4a41");
  px(ctx, hx + 2, hy - 5, 12, 2, "#ef4a41");
  px(ctx, hx + 5, hy + 3, 3, 5, "#8a5a3a");
  px(ctx, hx + 10, hy + 2, 3, 3, "#8fd0ff");
  for (let i = 0; i < 90; i++) {
    const x = R() * W,
      y = H * 0.8 + R() * H * 0.2;
    px(ctx, x, y, 1, 1, ["#ff5c9d", "#f8c623", "#ffffff", "#8d5cf0"][i % 4]);
  }
}

/** The river with stone ghat steps along the bottom: the stage for the home page's top-three podium. */
function ghat(cv: HTMLCanvasElement, opt: { seed?: number } = {}) {
  river(cv, { ...opt, bridge: true });
  const W = cv.width,
    H = cv.height,
    ctx = cv.getContext("2d") as Ctx;
  const top = Math.round(H * 0.8);
  const steps = ["#efe6d4", "#e4d8c0", "#d8c9ad", "#cdbc9c"];
  const sh = (H - top) / steps.length;
  for (const [i, c] of steps.entries()) {
    px(ctx, 0, top + i * sh, W, sh + 1, c);
    px(ctx, 0, top + i * sh, W, 1, "#bfae8e");
  }
  px(ctx, 0, top - 1, W, 1, "#a99878");
}

const DRAW = { river, hills, ghat };

export function PixelScene({
  scene,
  seed = 7,
  width = 300,
  height = 120,
}: {
  scene: keyof typeof DRAW;
  seed?: number;
  width?: number;
  height?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) DRAW[scene](ref.current, { seed });
  }, [scene, seed]);
  return (
    <canvas
      ref={ref}
      width={width}
      height={height}
      className="px-scene"
      aria-hidden
    />
  );
}
