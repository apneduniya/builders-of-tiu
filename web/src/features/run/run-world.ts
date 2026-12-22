// The run itself, with no drawing and no DOM: a course laid out as the cat goes, the jump, and what it hits. Everything is
// in scene cells and seconds, y counts up from the ground, so the same run plays on a phone and a wide screen.

export type Kind = "cups" | "bricks" | "taxi" | "crow" | "ledge" | "bit";
export type Thing = {
  kind: Kind;
  /** left edge along the course, and height of its foot above the ground */
  x: number;
  y: number;
  /** cells a second along the course (crows fly to meet the cat) */
  vx: number;
  got: boolean;
};
export type World = {
  /** how far the cat's left edge has come */
  x: number;
  speed: number;
  y: number;
  vy: number;
  onGround: boolean;
  ducking: boolean;
  /** seconds left in which a press still counts, and since leaving the ground */
  buffer: number;
  air: number;
  bits: number;
  dead: boolean;
  t: number;
  things: Thing[];
  /** where the next group of things starts */
  next: number;
  lastGroup: number;
  rand: () => number;
};
export type Input = { jump: boolean; held: boolean; duck: boolean };

export const START_SPEED = 62;
/** it has just woken up: a slow first second, then the real pace */
const WAKE_SPEED = 20;
const WAKE_GAIN = 40;
const TOP_SPEED = 118;
/** cells a second gained each second */
const GAIN = 0.75;
const GRAVITY = 401;
const JUMP = 144;
/** letting go early cuts the rise */
const CUT = 0.45;
const COYOTE = 0.07;
const BUFFER = 0.13;
/** how much higher than its feet the cat can step up without stopping */
const STEP = 6;
/** cells in one day of the streak */
const DAY = 18;

/** the cat's body inside its 27-cell drawing, kinder than the drawing */
export const CAT_BOX = { x0: 7, x1: 21, stand: 13, duck: 8 };

type Box = { x: number; y: number; w: number; h: number; solid: boolean };
/** what can be hit or stood on. Solid: land on top, but don't run into its side. A ledge only catches a fall. */
export const BOXES: Record<Exclude<Kind, "bit">, Box[]> = {
  cups: [
    { x: 1, y: 0, w: 12, h: 5, solid: false },
    { x: 5, y: 5, w: 5, h: 4, solid: false },
  ],
  bricks: [{ x: 0, y: 0, w: 14, h: 10, solid: true }],
  taxi: [
    { x: 1, y: 0, w: 27, h: 7, solid: true },
    { x: 7, y: 7, w: 14, h: 5, solid: true },
  ],
  crow: [{ x: 2, y: 1, w: 15, h: 4, solid: false }],
  ledge: [{ x: 0, y: 0, w: 35, h: 4, solid: false }],
};
const LEDGE_TOP = 4;
export const BIT_SIZE = 5;
/** a crow at this height clears a ducking cat and not a standing one */
const CROW_Y = 9;
/** crows set off once they are this close, so they never drift into the group before them */
const CROW_NEAR = 118;

export function seeded(seed: number) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Put = (kind: Kind, x: number, y?: number, vx?: number) => void;
/** squares along the arc of a jump over something centred at cx */
const arc = (put: Put, cx: number, top: number) => {
  for (const [dx, dy] of [
    [-22, -9],
    [-12, -2],
    [-2.5, 0],
    [7, -2],
    [17, -9],
  ])
    put("bit", cx + dx, top + dy);
};
const line = (put: Put, x: number, y: number, n: number) => {
  for (let i = 0; i < n; i++) put("bit", x + i * 7, y);
};

/** each group starts at x and returns its length; `from` is the speed at which it joins the mix */
const GROUPS: { from: number; lay: (put: Put, x: number) => number }[] = [
  {
    from: 0,
    lay: (put, x) => {
      put("cups", x);
      arc(put, x + 7, 24);
      return 14;
    },
  },
  {
    from: 0,
    lay: (put, x) => {
      put("bricks", x);
      line(put, x - 2, 15, 3);
      return 14;
    },
  },
  {
    from: 0,
    lay: (put, x) => {
      put("taxi", x);
      line(put, x + 7, 18, 2);
      return 30;
    },
  },
  {
    // a week, up on a ledge: jump for it or run underneath
    from: 0,
    lay: (put, x) => {
      put("ledge", x, 19);
      line(put, x, 25, 5);
      return 35;
    },
  },
  {
    from: 66,
    lay: (put, x) => {
      // it flies back towards the cat, so it starts further on
      put("crow", x + 22, CROW_Y, -14);
      return 30;
    },
  },
  {
    from: 74,
    lay: (put, x) => {
      put("bricks", x);
      put("ledge", x + 26, 19);
      line(put, x + 26, 25, 5);
      put("cups", x + 38);
      return 61;
    },
  },
  {
    from: 80,
    lay: (put, x) => {
      put("cups", x);
      put("cups", x + 13);
      arc(put, x + 13, 25);
      return 27;
    },
  },
  {
    from: 88,
    lay: (put, x) => {
      put("taxi", x);
      put("bricks", x + 32);
      line(put, x + 10, 19, 5);
      return 46;
    },
  },
];

/** the first things on the course are always the same: they are the picture shown before the run starts */
const OPENING: [group: number, at: number][] = [
  [0, 104],
  [2, 184],
  [3, 272],
];

export function newWorld(seed: number): World {
  const w: World = {
    x: 0,
    speed: WAKE_SPEED,
    y: 0,
    vy: 0,
    onGround: true,
    ducking: false,
    buffer: 0,
    air: 0,
    bits: 0,
    dead: false,
    t: 0,
    things: [],
    next: 0,
    lastGroup: 3,
    rand: seeded(seed),
  };
  const put = putter(w);
  for (const [g, at] of OPENING) w.next = at + GROUPS[g].lay(put, at) + 66;
  return w;
}

const putter =
  (w: World): Put =>
  (kind, x, y = 0, vx = 0) =>
    w.things.push({ kind, x, y, vx, got: false });

/** lay the course up to `to`, with room to land and see the next thing between groups */
function lay(w: World, to: number) {
  const put = putter(w);
  while (w.next < to) {
    const open = GROUPS.map((g, i) => ({ g, i })).filter(
      ({ g, i }) =>
        g.from <= Math.max(START_SPEED, w.speed) && i !== w.lastGroup,
    );
    const { g, i } = open[Math.floor(w.rand() * open.length)];
    w.lastGroup = i;
    w.next +=
      g.lay(put, w.next) +
      Math.max(START_SPEED, w.speed) * (0.82 + w.rand() * 0.5);
  }
}

export const day = (w: World) => 1 + Math.floor(w.x / DAY);

/** One fixed step. `view` is how many cells of the course are on screen ahead of the cat's left edge; `behind`
 * is how far back things are kept, which must reach past the screen's left edge. */
export function step(
  w: World,
  input: Input,
  dt: number,
  view: number,
  behind = 80,
) {
  if (w.dead) return;
  w.t += dt;
  // a narrow screen shows less of what's coming, so it tops out slower
  const top = Math.min(TOP_SPEED, Math.max(78, view * 0.75));
  w.speed = Math.min(
    top,
    w.speed + (w.speed < START_SPEED ? WAKE_GAIN : GAIN) * dt,
  );
  const fromX = w.x;
  w.x += w.speed * dt;
  lay(w, w.x + view + 60);

  w.buffer = input.jump ? BUFFER : Math.max(0, w.buffer - dt);
  w.air = w.onGround ? 0 : w.air + dt;
  if (w.buffer > 0 && (w.onGround || (w.air < COYOTE && w.vy <= 0))) {
    w.vy = JUMP;
    w.onGround = false;
    w.buffer = 0;
    w.air = COYOTE;
  }
  if (!w.onGround && w.vy > JUMP * CUT && !input.held) w.vy = JUMP * CUT;
  w.ducking = input.duck;

  const fromY = w.y;
  if (!w.onGround) {
    w.vy -= GRAVITY * (input.duck ? 2.2 : 1) * dt; // ducking in the air drops faster
    w.y += w.vy * dt;
  }

  // the ground, or the top of what's below
  const l = w.x + CAT_BOX.x0;
  const r = w.x + CAT_BOX.x1;
  let floor = 0;
  for (const o of w.things) {
    if (o.x < w.x + CROW_NEAR) o.x += o.vx * dt;
    if (o.kind === "bit" || o.kind === "crow" || o.kind === "cups") continue;
    if (o.kind === "ledge") {
      const t = o.y + LEDGE_TOP;
      if (r > o.x && l < o.x + 35 && fromY >= t - 0.01)
        floor = Math.max(floor, t);
      continue;
    }
    for (const b of BOXES[o.kind]) {
      if (r <= o.x + b.x || l >= o.x + b.x + b.w) continue;
      const t = o.y + b.y + b.h;
      if (Math.max(w.y, fromY) >= t - STEP && w.vy <= 0)
        floor = Math.max(floor, t);
    }
  }
  if (w.y <= floor && w.vy <= 0) {
    w.y = floor;
    w.vy = 0;
    w.onGround = true;
  } else if (w.onGround && w.y > floor) {
    w.onGround = false; // ran off an edge
    w.air = 0;
  }

  const h = w.ducking ? CAT_BOX.duck : CAT_BOX.stand;
  for (const o of w.things) {
    if (o.got || o.kind === "ledge") continue;
    if (o.kind === "bit") {
      // squares are picked up by the whole drawing, not just the body
      if (
        w.x + 25 > o.x &&
        w.x + 2 < o.x + BIT_SIZE &&
        w.y + 15 > o.y &&
        w.y < o.y + BIT_SIZE
      ) {
        o.got = true;
        w.bits++;
      }
      continue;
    }
    for (const b of BOXES[o.kind]) {
      if (r <= o.x + b.x || l >= o.x + b.x + b.w) continue;
      const foot = o.y + b.y;
      if (w.y + h <= foot || w.y >= foot + b.h - 0.01) continue;
      // brushing the top edge of something solid on the way up is not a crash
      if (b.solid && w.y >= foot + b.h - STEP) continue;
      w.dead = true;
      return;
    }
  }
  if (w.things.length && w.things[0].x < fromX - behind)
    w.things = w.things.filter((o) => o.x > w.x - behind);
}
