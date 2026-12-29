// The footer's heart, as shapes on a 16-cell grid: how its body and eyes look for a given squash, lean, turn and mood.
// It is never scaled or rotated as a picture: every pose is worked out afresh in whole cells, which is what keeps it
// pixel art while it moves. No DOM, so the server draws it at rest and tests can check it. heart-life.ts moves it.

export const N = 16;
/** room around the grid for leaning (left and right) and hopping (above) */
const SIDE = 6;
const ABOVE = 10;
const W = N + SIDE * 2;
const H = N + ABOVE;
const MID = SIDE + N / 2;

export type Look = "open" | "big" | "blink" | "closed" | "happy" | "dizzy";
export type Pose = {
  /** above 0 is flat and wide, below 0 tall and thin */
  squash: number;
  lean: number;
  /** radians away from facing you */
  turn: number;
  /** cells moved; up is negative */
  dx: number;
  dy: number;
  gazeX: number;
  gazeY: number;
  look: Look;
  /** which picture of the dizzy eyes */
  spin: number;
};
export const REST: Pose = {
  squash: 0,
  lean: 0,
  turn: 0,
  dx: 0,
  dy: 0,
  gazeX: 0,
  gazeY: 0,
  look: "open",
  spin: 0,
};
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** poses move in steps of 1/24, so nearly equal ones share a drawing */
const snap = (v: number) => Math.round(v * 24) / 24;

/** two round lobes over a point */
function inHeart(x: number, y: number) {
  const lobe = (cx: number) => (x - cx) ** 2 + (y - 7) ** 2 < 3.8 ** 2;
  const half = ((15.6 - y) / (15.6 - 8.2)) * 6.5;
  return lobe(5.2) || lobe(10.8) || (y >= 8.2 && Math.abs(x - 8) < half);
}

function fillBody(sx: number, sy: number, lean: number) {
  const on = new Uint8Array(W * H);
  for (let row = 0; row < H; row++) {
    const up = (row + 0.5 - H) / sy;
    const shift = Math.round(lean * up);
    for (let col = 0; col < W; col++)
      if (inHeart(N / 2 + (col + 0.5 - MID + shift) / sx, N + up))
        on[row * W + col] = 1;
  }
  // smooth the outline: a bump one cell proud and one or two rows tall goes
  const edge = (row: number, side: number) => {
    if (row < 0 || row >= H) return null;
    for (let i = 0; i < W; i++) {
      const col = side < 0 ? i : W - 1 - i;
      if (on[row * W + col]) return col;
    }
    return null;
  };
  for (const side of [-1, 1])
    for (let row = 1; row < H - 1; row++)
      for (const tall of [1, 2]) {
        const at = edge(row, side);
        const over = edge(row - 1, side);
        const under = edge(row + tall, side);
        if (at === null || over === null || under === null) continue;
        if (tall === 2 && edge(row + 1, side) !== at) continue;
        if (over === at - side && under === at - side)
          for (let k = 0; k < tall; k++) on[(row + k) * W + at] = 0;
      }
  return on;
}

type Cell = [number, number];
const RING: Cell[] = [
  [-1, -1],
  [0, -1],
  [1, -1],
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
];
/** the left eye's cells, its top at (x, y) and `tall` cells high; the right one mirrors it */
function eye(look: Look, x: number, y: number, tall: number, spin: number) {
  const bar = (top: number, h: number): Cell[] =>
    Array.from({ length: h }, (_, i) => [x, top + i]);
  const mid = Math.floor(tall / 2);
  switch (look) {
    case "open":
      return bar(y, tall);
    case "big":
      return bar(y - 1, tall + 1);
    case "blink":
      return bar(
        y + Math.ceil(tall / 2),
        Math.max(1, mid - (tall >= 4 ? 1 : 0)),
      );
    case "closed": {
      const low = y + tall - 1 - (tall >= 4 ? 1 : 0);
      return [
        [x - 1, low],
        [x, low],
      ] as Cell[];
    }
    case "happy":
      return [
        [x, y + mid - 1],
        [x - 1, y + mid],
        [x + 1, y + mid],
      ] as Cell[];
    case "dizzy":
      return RING.filter((_, i) => i !== spin % 8 && i !== (spin + 1) % 8).map(
        ([a, b]): Cell => [x + a, y + Math.floor((tall - 1) / 2) + b],
      );
  }
}
/** what to try when a look doesn't fit the pose */
const INSTEAD: Partial<Record<Look, Look>> = {
  big: "open",
  happy: "closed",
  dizzy: "closed",
};

/** runs of cells as rectangles, equal runs in neighbouring rows joined */
function toPath(cells: Uint8Array) {
  let d = "";
  let open = new Map<string, { x: number; y: number; w: number; h: number }>();
  for (let y = 0; y <= H; y++) {
    const now: typeof open = new Map();
    for (let x = 0; y < H && x < W; x++) {
      if (!cells[y * W + x]) continue;
      let w = 1;
      while (x + w < W && cells[y * W + x + w]) w++;
      const key = `${x} ${w}`;
      const run = open.get(key) ?? { x, y, w, h: 0 };
      run.h++;
      open.delete(key);
      now.set(key, run);
      x += w;
    }
    for (const r of open.values())
      d += `M${r.x - SIDE} ${r.y - ABOVE}h${r.w}v${r.h}h${-r.w}z`;
    open = now;
  }
  return d;
}

const bodies = new Map<string, Uint8Array>();

/** the two paths of a pose, in cells of the 16-cell grid; a hop goes above it */
export function drawHeart(p: Pose) {
  const facing = Math.cos(p.turn);
  const sx = snap(
    clamp(
      clamp(1 + p.squash * 0.7, 0.8, 1.28) * (0.5 + 0.5 * Math.abs(facing)),
      0.5,
      1.28,
    ),
  );
  const sy = snap(clamp(1 - p.squash, 0.7, 1.25));
  const lean = snap(clamp(p.lean, -0.28, 0.28));
  const key = `${sx} ${sy} ${lean}`;
  let on = bodies.get(key);
  if (!on) {
    if (bodies.size > 400) bodies.clear();
    on = fillBody(sx, sy, lean);
    bodies.set(key, on);
  }
  const body = on;
  const dx = Math.round(p.dx);
  const dy = Math.round(p.dy);
  const moved = new Uint8Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const from = y - dy;
      if (from < 0 || from >= H || x - dx < 0 || x - dx >= W) continue;
      moved[y * W + x] = body[from * W + x - dx];
    }

  const white = new Uint8Array(W * H);
  // turned away: no face to see
  if (facing >= 0.35) {
    const tall = Math.max(1, Math.round(3 * sy));
    const level = H + (7.9 - N) * sy + dy;
    const top = Math.round(level - tall / 2);
    // the eyes sit 2 cells either side of the middle, moved by the lean at their height
    const at = (side: number) => MID + (side * 2 * sx - lean * (7.9 - N)) + dx;
    // not at(1) - at(-1): the lean leaves a rounding error there, enough to lose a cell
    let gap = Math.max(1, Math.round(4 * sx - 1));
    // centred on the body's own row, which a lean has shifted
    const row = clamp(Math.round(level) - dy, 0, H - 1);
    let l = Math.round(MID) - 1;
    let r = l;
    while (l > 0 && body[row * W + l - 1]) l--;
    while (r < W - 1 && body[row * W + r + 1]) r++;
    const across = r - l + 1;
    if ((across - 2 - gap) % 2) gap += gap > 1 ? -1 : 1;
    const x = l + dx + (across - 2 - gap) / 2;
    const mirror = 2 * x + 1 + gap;

    // an eye only shows with body all round it
    const inside = ([cx, cy]: Cell) => {
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) {
          const a = cx + i;
          const b = cy + j;
          if (a < 0 || b < 0 || a >= W || b >= H || !moved[b * W + a])
            return false;
        }
      return true;
    };
    const both = (look: Look, gx: number, gy: number, nearer = 0) =>
      eye(look, x, top, tall, p.spin).flatMap(([a, b]): Cell[] => [
        [a + nearer + gx, b + gy],
        [mirror - a - nearer + gx, b + gy],
      ]);
    const gx = Math.round(p.gazeX + Math.sin(p.turn) * 1.6);
    const gy = Math.round(p.gazeY);
    const s = Math.sign(gx);
    const tries: [number, number, number?][] = [
      [gx, gy],
      [s, gy],
      [gx, 0],
      [s, 0],
      [0, gy],
      [0, 0],
      [0, 1],
      [0, -1],
      [0, 0, 1],
      [0, 1, 1],
    ];
    let face: Cell[] | undefined;
    for (
      let look: Look | undefined = p.look;
      look && !face;
      look = INSTEAD[look]
    )
      for (const [a, b, c] of tries) {
        const cells = both(look, a, b, c);
        if (!cells.every(inside)) continue;
        face = cells;
        break;
      }
    for (const [a, b] of face ?? both("open", 0, 0).filter(inside))
      white[b * W + a] = 1;
  }
  for (let i = 0; i < moved.length; i++) if (white[i]) moved[i] = 0;
  return { body: toPath(moved), eyes: toPath(white) };
}
