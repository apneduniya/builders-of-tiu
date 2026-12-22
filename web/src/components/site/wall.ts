// The footer's wall: one brick for every student, laid in running bond, with the site's name painted across it and the
// top courses still being built. This is the layout only, shared by the drawing (wall-art.ts, at build time) and by
// wall-view.tsx, which finds your brick in it. Everything is in scene cells; one cell is `px` CSS px, always whole.

export type WallSize = {
  /** the narrowest window this wall is for */
  min: number;
  /** the wall's width in cells: the content column at `min` */
  w: number;
  px: number;
  /** a brick's length and height, without mortar */
  bl: number;
  bh: number;
};
/** widest first, as <picture> wants them */
export const WALLS: WallSize[] = [
  { min: 1208, w: 290, px: 4, bl: 10, bh: 4 },
  { min: 960, w: 228, px: 4, bl: 8, bh: 3 },
  { min: 720, w: 168, px: 4, bl: 8, bh: 4 },
  { min: 520, w: 162, px: 3, bl: 8, bh: 4 },
  { min: 376, w: 114, px: 3, bl: 6, bh: 2 },
  { min: 0, w: 144, px: 2, bl: 8, bh: 3 },
];

// a sign painter's capitals: 2-cell strokes, 9 cells tall
export const GLYPHS: Record<string, string[]> = {
  B: [
    "111110",
    "110011",
    "110011",
    "110011",
    "111110",
    "110011",
    "110011",
    "110011",
    "111110",
  ],
  U: [
    "110011",
    "110011",
    "110011",
    "110011",
    "110011",
    "110011",
    "110011",
    "110011",
    "011110",
  ],
  I: ["11", "11", "11", "11", "11", "11", "11", "11", "11"],
  L: [
    "11000",
    "11000",
    "11000",
    "11000",
    "11000",
    "11000",
    "11000",
    "11111",
    "11111",
  ],
  D: [
    "111110",
    "110011",
    "110011",
    "110011",
    "110011",
    "110011",
    "110011",
    "110011",
    "111110",
  ],
  E: [
    "11111",
    "11111",
    "11000",
    "11000",
    "11110",
    "11000",
    "11000",
    "11111",
    "11111",
  ],
  R: [
    "111110",
    "110011",
    "110011",
    "110011",
    "111110",
    "110110",
    "110011",
    "110011",
    "110011",
  ],
  S: [
    "011111",
    "111111",
    "110000",
    "110000",
    "011110",
    "000011",
    "000011",
    "111111",
    "111110",
  ],
  O: [
    "011110",
    "110011",
    "110011",
    "110011",
    "110011",
    "110011",
    "110011",
    "110011",
    "011110",
  ],
  F: [
    "11111",
    "11111",
    "11000",
    "11000",
    "11110",
    "11000",
    "11000",
    "11000",
    "11000",
  ],
  T: [
    "111111",
    "111111",
    "001100",
    "001100",
    "001100",
    "001100",
    "001100",
    "001100",
    "001100",
  ],
  " ": ["000", "000", "000", "000", "000", "000", "000", "000", "000"],
};
export const TALL = 9;
const wide = (s: string) =>
  [...s].reduce((n, c) => n + GLYPHS[c][0].length + 1, -1);

export type Brick = { x: number; y: number };

/** where every brick lies, bottom course first */
export function layWall(size: WallSize, n: number) {
  const ux = size.bl + 1;
  const uy = size.bh + 1;
  const half = Math.floor(ux / 2);
  const per = Math.max(1, Math.floor((size.w + 1 - half) / ux));
  const courses: number[] = [];
  for (let left = n; left > 0; left -= per) courses.push(Math.min(per, left));
  // the last three courses step back towards the top right, the way a wall is left at the end of a day
  const c = courses.length;
  if (c > 3) {
    const gap = per - courses[c - 1];
    const low = Math.floor(gap * 0.16);
    const mid = Math.floor(gap * 0.32);
    courses[c - 3] -= low;
    courses[c - 2] -= mid;
    courses[c - 1] += low + mid;
  }
  const h = c * uy;
  const bricks: Brick[] = [];
  courses.forEach((len, row) => {
    for (let i = 0; i < len; i++)
      bricks.push({
        x: i * ux + (row % 2 ? half : 0),
        y: h - (row + 1) * uy + 1,
      });
  });

  // the name, as large as fits on whole courses: one line, or two where that lets it be larger
  const full = Math.max(0, c - 3) * uy;
  let paint: { x: number; y: number; k: number; lines: string[] } | null = null;
  for (const lines of [["BUILDERS OF TIU"], ["BUILDERS", "OF TIU"]]) {
    const across = Math.max(...lines.map(wide));
    const down = lines.length * TALL + (lines.length - 1) * 2;
    const k = Math.min(
      5,
      Math.floor((per * ux - 1 - half) / across),
      Math.floor((full - uy) / down),
    );
    if (k >= 2 && k > (paint?.k ?? 0))
      paint = {
        x: lines.length > 1 ? half : Math.round((size.w - across * k) / 2),
        y: h - full + Math.floor((full - down * k) / 2),
        k,
        lines,
      };
  }
  const top = paint?.y ?? 0;
  const foot = paint
    ? paint.y + (paint.lines.length * (TALL + 2) - 2) * paint.k
    : 0;
  /** bricks the lettering leaves alone: yours is one of these, so blue never cuts a letter */
  const clear = paint
    ? bricks.filter((b) => b.y + size.bh <= top || b.y >= foot)
    : bricks;
  return { h, bricks, clear, paint, per };
}

/** a steady number for a string (FNV-1a) */
export function hash(s: string) {
  let v = 0x811c9dc5;
  for (let i = 0; i < s.length; i++)
    v = Math.imul(v ^ s.charCodeAt(i), 0x01000193);
  return (v ^ (v >>> 15)) >>> 0;
}

/** the brick that is this student's: always the same one at a given size. It says nothing about rank. */
export function brickOf(size: WallSize, n: number, id: string): Brick | null {
  const { clear } = layWall(size, n);
  return clear.length ? clear[hash(id) % clear.length] : null;
}
