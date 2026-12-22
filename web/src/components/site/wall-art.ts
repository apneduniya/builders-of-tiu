// Draws the footer's wall (wall.ts) at build time, in the podium's day brick, as one small PNG per window size.
import { createHash } from "node:crypto";
import { GLYPHS, hash, layWall, TALL, type WallSize } from "./wall";

// day clay from podium-art.ts
const FACE = ["#c9573a", "#c15236", "#cf5f40"];
const LIT = "#e8896a";
const SHADE = "#9c3f27";
const MORTAR = "#c2aa8c";
const JOINT = "#8e7659";
// whitewash on brick: lit edge, face, right end, and the joints showing through it
const LIME = ["#fdfaf3", "#f7f1e5", "#efe6d5", "#e4d8c2"];
// the sign painter's shadow, one step right and down
const DEEP = ["#5a2416", "#6f3020"];

export function paintWall(size: WallSize, n: number) {
  const { h, bricks, paint } = layWall(size, n);
  const { w, bl, bh } = size;
  const cells: (string | null)[] = new Array(w * h).fill(null);
  const set = (x: number, y: number, c: string) => {
    if (x >= 0 && y >= 0 && x < w && y < h) cells[y * w + x] = c;
  };
  const bed = new Uint8Array(w * h); // mortar

  bricks.forEach((b, n) => {
    const r = hash(`brick ${n}`);
    const face = r % 13 === 0 ? "#ad4830" : FACE[r % 3];
    // the bed under the brick and the joint at its right, only where the wall has something to hold
    for (let i = 0; i <= bl; i++) {
      set(b.x + i, b.y + bh, i === bl ? JOINT : MORTAR);
      if (b.x + i < w) bed[(b.y + bh) * w + b.x + i] = 1;
    }
    for (let j = 0; j < bh; j++)
      for (let i = 0; i <= bl; i++) {
        const c =
          i === bl
            ? MORTAR
            : i === bl - 1 && j > 0
              ? SHADE
              : j === 0
                ? LIT
                : hash(`${n} ${i} ${j}`) % 40 === 0
                  ? SHADE
                  : face;
        set(b.x + i, b.y + j, c);
        if (i === bl && b.x + i < w) bed[(b.y + j) * w + b.x + i] = 1;
      }
  });
  // no mortar hanging past the last brick of a course
  const ends = new Map<number, number>();
  for (const b of bricks) ends.set(b.y, Math.max(ends.get(b.y) ?? 0, b.x + bl));
  for (const [y, x] of ends)
    for (let j = 0; j <= bh; j++) if (x < w) cells[(y + j) * w + x] = null;

  if (paint) {
    const letters = new Uint8Array(w * h);
    paint.lines.forEach((line, l) => {
      let gx = paint.x;
      const gy = paint.y + l * (TALL + 2) * paint.k;
      for (const ch of line) {
        const g = GLYPHS[ch];
        for (let j = 0; j < TALL * paint.k; j++)
          for (let i = 0; i < g[0].length * paint.k; i++)
            if (g[Math.floor(j / paint.k)][Math.floor(i / paint.k)] === "1")
              letters[(gy + j) * w + gx + i] = 1;
        gx += (g[0].length + 1) * paint.k;
      }
    });
    const drop = paint.k > 2 ? 2 : 1;
    for (let i = 0; i < w * h; i++) {
      const was = cells[i];
      if (!was) continue;
      if (letters[i])
        cells[i] = LIME[bed[i] ? 3 : was === LIT ? 0 : was === SHADE ? 2 : 1];
      else
        for (let d = 1; d <= drop; d++)
          if (letters[i - d * w - d]) {
            cells[i] = DEEP[bed[i] ? 1 : 0];
            break;
          }
    }
  }

  return { w, h, cells };
}

const PICTURES = new Map<number, { file: string; w: number; h: number }>();
/** a wall's file name (named by what is in it, so browsers can keep it for good) and its size in CSS px */
export function wallFile(size: WallSize, n: number) {
  let p = PICTURES.get(size.min);
  if (!p) {
    const { w, h, cells } = paintWall(size, n);
    const id = createHash("sha256")
      .update(`${w} ${cells.join()}`)
      .digest("hex")
      .slice(0, 10);
    p = { file: `${size.w}-${id}.png`, w: w * size.px, h: h * size.px };
    PICTURES.set(size.min, p);
  }
  return p;
}

/** one image pixel per cell; the page scales it up in whole steps */
export async function wallPng(size: WallSize, n: number) {
  // loaded here, not at the top: only the image route needs it, and it would make the footer's module async
  const { default: sharp } = await import("sharp");
  const { w, h, cells } = paintWall(size, n);
  const px = Buffer.alloc(w * h * 4);
  cells.forEach((c, i) => {
    if (c) px.writeUInt32BE(Number.parseInt(`${c.slice(1)}ff`, 16), i * 4);
  });
  return sharp(px, { raw: { width: w, height: h, channels: 4 } })
    .png({ palette: true, compressionLevel: 9 })
    .toBuffer();
}
