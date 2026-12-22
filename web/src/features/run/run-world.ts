// The run itself, with no drawing and no DOM: a course laid out as the cat goes, the jump, and what it hits. Everything is
// in scene cells and seconds, y counts up from the ground, so the same run plays on a phone and a wide screen.

export type Kind =
  | "cups"
  | "bricks"
  | "taxi"
  | "tram"
  | "crow"
  | "ledge"
  | "parcel"
  | "bit";
/** what just happened, for the drawing and the sound; the caller empties the list */
export type Happening = {
  what: "jump" | "land" | "bit" | "smash" | "stomp" | "open" | "fish" | "saved";
  x: number;
  y: number;
  /** commits it was worth */
  n: number;
};
export type Thing = {
  kind: Kind;
  /** left edge along the course, and height of its foot above the ground */
  x: number;
  y: number;
  /** cells a second along the course (crows fly to meet the cat) */
  vx: number;
  /** picked up, smashed, or (a parcel) opened */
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
  /** things landed on since the cat last touched the ground */
  chain: number;
  /** a fish eaten: the next crash is forgiven */
  spare: boolean;
  /** seconds left in which nothing hurts, after a forgiven crash */
  safe: number;
  dead: boolean;
  t: number;
  happened: Happening[];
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
/** a held jump hangs a little at the top, and every fall is quicker than its rise */
const HANG = 0.62;
const HANG_BELOW = 34;
const FALL = 1.16;
/** off a cup or a crow: a hop, or nearly a whole jump if the button is held */
const BOUNCE = 92;
const BOUNCE_HELD = 134;
/** commits for each thing landed on in one go */
const CHAIN = [1, 2, 4, 8];
const PARCEL_BITS = 3;
const SAFE = 1.3;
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
  // the last tram's flat roof is a road of its own
  tram: [{ x: 1, y: 0, w: 70, h: 15, solid: true }],
  crow: [{ x: 2, y: 1, w: 15, h: 4, solid: false }],
  ledge: [{ x: 0, y: 0, w: 35, h: 4, solid: false }],
  parcel: [{ x: 0, y: 0, w: 13, h: 11, solid: false }],
};
const LEDGE_TOP = 4;
export const BIT_SIZE = 5;
/** a crow at this height clears a ducking cat and not a standing one */
const CROW_Y = 9;
const CROW_SPEED = 30;
/** Crows fly high and glide down as they near, level for the last half second, then climb away. `ahead` is how far in
 * front of the cat's left edge the crow is. */
export function crowHeight(ahead: number) {
  const k = ahead > 0 ? (ahead - 66) / 80 : (-ahead - 24) / 60;
  const t = Math.min(1, Math.max(0, k));
  return CROW_Y + (ahead > 0 ? 24 : 16) * t * t * (3 - 2 * t);
}
/** a parcel hangs where a full jump knocks it and a running cat passes under */
export const PARCEL_Y = 29;
const HEAD = 15;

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
      put("crow", x);
      return 18;
    },
  },
  {
    from: 0,
    lay: (put, x) => {
      put("parcel", x, PARCEL_Y);
      return 13;
    },
  },
  {
    // up onto the tram and along its roof
    from: 68,
    lay: (put, x) => {
      put("tram", x);
      line(put, x + 16, 20, 7);
      return 72;
    },
  },
  {
    // a parcel over a stack: off the cups, into the parcel
    from: 70,
    lay: (put, x) => {
      put("cups", x);
      put("parcel", x + 22, PARCEL_Y + 2);
      return 35;
    },
  },
  {
    // two crows, close enough to bounce from one to the other
    from: 84,
    lay: (put, x) => {
      put("crow", x);
      put("crow", x + 40);
      return 58;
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
  [5, 262],
  [3, 302],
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
    chain: 0,
    spare: false,
    safe: 0,
    dead: false,
    t: 0,
    happened: [],
    things: [],
    next: 0,
    lastGroup: 3,
    rand: seeded(seed),
  };
  const put = putter(w);
  for (const [g, at] of OPENING) w.next = at + GROUPS[g].lay(put, at) + 60;
  return w;
}

const putter =
  (w: World): Put =>
  (kind, x, y = 0, vx = 0) => {
    if (kind === "crow") {
      // it is in the air all along, so it sets off far enough away to meet the cat at x
      const pace = Math.max(START_SPEED, w.speed);
      const away = Math.max(0, x - w.x);
      const at = x + (away / pace) * CROW_SPEED;
      w.things.push({
        kind,
        x: at,
        y: crowHeight(at - w.x),
        vx: -CROW_SPEED,
        got: false,
      });
    } else w.things.push({ kind, x, y, vx, got: false });
  };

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
  const tell = (what: Happening["what"], x: number, y: number, n = 0) =>
    w.happened.push({ what, x, y, n });

  w.safe = Math.max(0, w.safe - dt);
  w.buffer = input.jump ? BUFFER : Math.max(0, w.buffer - dt);
  w.air = w.onGround ? 0 : w.air + dt;
  if (w.buffer > 0 && (w.onGround || (w.air < COYOTE && w.vy <= 0))) {
    w.vy = JUMP;
    w.onGround = false;
    w.buffer = 0;
    w.air = COYOTE;
    tell("jump", w.x, w.y);
  }
  // letting go early cuts a jump short; a bounce has already chosen its height
  if (!w.onGround && w.chain === 0 && w.vy > JUMP * CUT && !input.held)
    w.vy = JUMP * CUT;
  w.ducking = input.duck;

  const fromY = w.y;
  if (!w.onGround) {
    let g = GRAVITY;
    if (input.duck)
      g *= 2.2; // ducking in the air pounces
    else if (input.held && Math.abs(w.vy) < HANG_BELOW) g *= HANG;
    else if (w.vy < 0) g *= FALL;
    w.vy -= g * dt;
    w.y += w.vy * dt;
  }

  const l = w.x + CAT_BOX.x0;
  const r = w.x + CAT_BOX.x1;
  const over = (o: Thing, b: Box, slack = 0) =>
    r + slack > o.x + b.x && l - slack < o.x + b.x + b.w;

  for (const o of w.things) {
    o.x += o.vx * dt;
    if (o.kind === "crow") o.y = crowHeight(o.x - w.x);
  }

  // coming down on cups or a crow: it gives way and the cat bounces
  if (!w.onGround && w.vy < 0)
    for (const o of w.things) {
      if (o.got || (o.kind !== "cups" && o.kind !== "crow")) continue;
      const b = BOXES[o.kind].findLast((b) => over(o, b, 2));
      if (!b) continue;
      const t = o.y + b.y + b.h;
      if (w.y > t || fromY < t - STEP) continue;
      o.got = true;
      const n = CHAIN[Math.min(w.chain, CHAIN.length - 1)];
      w.chain++;
      w.bits += n;
      w.vy = input.held ? BOUNCE_HELD : BOUNCE;
      w.y = Math.max(w.y, t);
      tell(o.kind === "cups" ? "smash" : "stomp", o.x, o.y, n);
      break;
    }

  // going up into a parcel: it opens, and the cat comes back down
  if (w.vy > 0)
    for (const o of w.things) {
      if (o.kind !== "parcel" || o.got || !over(o, BOXES.parcel[0], 3))
        continue;
      if (w.y + HEAD < o.y || fromY + HEAD > o.y + 6) continue;
      o.got = true;
      w.vy = -12;
      if (!w.spare && w.rand() < 0.4) {
        w.spare = true;
        tell("fish", o.x, o.y);
      } else {
        w.bits += PARCEL_BITS;
        tell("open", o.x, o.y, PARCEL_BITS);
      }
    }

  // the ground, or the top of what's below
  let floor = 0;
  for (const o of w.things) {
    if (o.kind === "ledge") {
      const t = o.y + LEDGE_TOP;
      if (over(o, BOXES.ledge[0]) && fromY >= t - 0.01)
        floor = Math.max(floor, t);
      continue;
    }
    if (o.kind !== "bricks" && o.kind !== "taxi" && o.kind !== "tram") continue;
    for (const b of BOXES[o.kind]) {
      if (!over(o, b)) continue;
      const t = o.y + b.y + b.h;
      if (Math.max(w.y, fromY) >= t - STEP && w.vy <= 0)
        floor = Math.max(floor, t);
    }
  }
  if (w.y <= floor && w.vy <= 0) {
    if (!w.onGround) tell("land", w.x, floor);
    w.y = floor;
    w.vy = 0;
    w.onGround = true;
    w.chain = 0;
  } else if (w.onGround && w.y > floor) {
    w.onGround = false; // ran off an edge
    w.air = 0;
  }

  const h = w.ducking ? CAT_BOX.duck : CAT_BOX.stand;
  for (const o of w.things) {
    if (o.got || o.kind === "ledge" || o.kind === "parcel") continue;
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
        tell("bit", o.x, o.y, 1);
      }
      continue;
    }
    if (w.safe > 0) continue;
    for (const b of BOXES[o.kind]) {
      if (!over(o, b)) continue;
      const foot = o.y + b.y;
      if (w.y + h <= foot || w.y >= foot + b.h - 0.01) continue;
      // brushing the top edge of something solid on the way up is not a crash
      if (b.solid && w.y >= foot + b.h - STEP) continue;
      if (w.spare) {
        w.spare = false;
        w.safe = SAFE;
        tell("saved", w.x, w.y);
        break;
      }
      w.dead = true;
      return;
    }
  }
  if (w.things.length && w.things[0].x < fromX - behind)
    w.things = w.things.filter((o) => o.x > w.x - behind);
}
