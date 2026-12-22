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
  what:
    | "jump"
    | "land"
    | "bit"
    | "smash"
    | "stomp"
    | "open"
    | "fish"
    | "saved"
    /** the week is full: the zoomies start; `calm` is when they end */
    | "zoom"
    | "calm"
    /** run straight through during the zoomies */
    | "bash"
    /** the warnings: a taxi about to move, a crow coming in low */
    | "honk"
    | "caw";
  /** what it happened to, where the drawing needs to know */
  kind?: Kind;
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
  /** a crow that comes in at the cat's feet: jump it, don't duck */
  low?: boolean;
  /** a taxi with someone in it: it honks, then comes at the cat, or lurches and brakes */
  driver?: "go" | "brake";
  /** seconds since it gave its warning */
  cue?: number;
};
export type World = {
  /** how far the cat's left edge has come */
  x: number;
  /** what the course is laid out for, and what the cat is really doing: faster during the zoomies */
  pace: number;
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
  /** how much of the week is filled, up to FULL, and seconds of zoomies left */
  week: number;
  zoom: number;
  dead: boolean;
  t: number;
  happened: Happening[];
  things: Thing[];
  /** where the next group of things starts */
  next: number;
  /** the last few groups, which don't come straight back */
  recent: number[];
  /** the course comes in waves: build up, a rush, then a calm stretch of commits; `left` is groups left in this part */
  wave: number;
  part: Part;
  left: number;
  rand: () => number;
};
type Part = "build" | "rush" | "calm";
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
/** what fills the week (seven squares of ten), how long the zoomies last, and how much faster they are */
export const FULL = 70;
export const ZOOM = 4;
const ZOOM_SPEED = 0.35;
const BASH_BITS = 1;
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
/** a low crow is down at the cat's feet well before it arrives, so there is time to see which kind it is */
const LOW_Y = 1;
export function lowCrowHeight(ahead: number) {
  const k = ahead > 0 ? (ahead - 84) / 62 : (-ahead - 24) / 60;
  const t = Math.min(1, Math.max(0, k));
  return LOW_Y + (ahead > 0 ? 32 : 24) * t * t * (3 - 2 * t);
}
const heightOf = (o: Pick<Thing, "low">, ahead: number) =>
  o.low ? lowCrowHeight(ahead) : crowHeight(ahead);

/** a taxi with a driver: seconds between the honk and moving, and how fast it comes */
const HONK = 0.35;
const CAB_SPEED = 44;
/** road kept clear in front of it */
const CAB_ROOM = 28;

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

type Put = (
  kind: Kind,
  x: number,
  y?: number,
  extra?: Pick<Thing, "low" | "driver">,
) => void;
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

/** each group starts at x and returns its length; `from` is the wave at which it joins the mix, so a phone, which tops out
 * slower, still meets all of them. `rush`: short enough to come thick and fast. */
const GROUPS: {
  from: number;
  rush?: true;
  lay: (put: Put, x: number, rand: () => number) => number;
}[] = [
  {
    from: 0,
    rush: true,
    lay: (put, x) => {
      put("cups", x);
      arc(put, x + 7, 24);
      return 14;
    },
  },
  {
    from: 0,
    rush: true,
    lay: (put, x) => {
      put("bricks", x);
      line(put, x - 2, 15, 3);
      return 14;
    },
  },
  {
    from: 0,
    rush: true,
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
    from: 0,
    rush: true,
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
    from: 1,
    lay: (put, x) => {
      put("tram", x);
      line(put, x + 16, 20, 7);
      return 72;
    },
  },
  {
    // a parcel over a stack: off the cups, into the parcel
    from: 1,
    lay: (put, x) => {
      put("cups", x);
      put("parcel", x + 22, PARCEL_Y + 2);
      return 35;
    },
  },
  {
    // two crows, close enough to bounce from one to the other
    from: 2,
    lay: (put, x) => {
      put("crow", x);
      put("crow", x + 40);
      return 58;
    },
  },
  {
    from: 2,
    lay: (put, x) => {
      put("bricks", x);
      put("ledge", x + 26, 19);
      line(put, x + 26, 25, 5);
      put("cups", x + 38);
      return 61;
    },
  },
  {
    from: 1,
    rush: true,
    lay: (put, x) => {
      put("cups", x);
      put("cups", x + 13);
      arc(put, x + 13, 25);
      return 27;
    },
  },
  {
    from: 3,
    lay: (put, x) => {
      put("taxi", x);
      put("bricks", x + 32);
      line(put, x + 10, 19, 5);
      return 46;
    },
  },
  {
    // a crow at the cat's feet
    from: 1,
    rush: true,
    lay: (put, x) => {
      put("crow", x, 0, { low: true });
      arc(put, x + 8, 24);
      return 18;
    },
  },
  {
    // a taxi with someone in it
    from: 1,
    lay: (put, x, rand) => {
      const driver = rand() < 0.6 ? "go" : "brake";
      put("taxi", x + CAB_ROOM, 0, { driver });
      line(put, x + CAB_ROOM + (driver === "go" ? -14 : 4), 22, 3);
      return CAB_ROOM + 30;
    },
  },
  {
    // one low, one high, or the other way round
    from: 3,
    lay: (put, x, rand) => {
      const low = rand() < 0.5;
      put("crow", x, 0, { low });
      put("crow", x + 62, 0, { low: !low });
      return 80;
    },
  },
];

/** the first cups are always there, in the picture before the run starts; what follows them is not */
const FIRST = 104;
const EARLY = [1, 2, 3, 5];

export function newWorld(seed: number): World {
  const w: World = {
    x: 0,
    pace: WAKE_SPEED,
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
    week: 0,
    zoom: 0,
    dead: false,
    t: 0,
    happened: [],
    things: [],
    next: FIRST,
    recent: [],
    wave: 0,
    part: "build",
    left: 1,
    rand: seeded(seed),
  };
  const put = putter(w);
  const early = [...EARLY];
  const opening = [0];
  while (opening.length < 4)
    opening.push(...early.splice(Math.floor(w.rand() * early.length), 1));
  for (const g of opening) {
    w.next += GROUPS[g].lay(put, w.next, w.rand) + 56;
    w.recent.push(g);
  }
  return w;
}

const putter =
  (w: World): Put =>
  (kind, x, y = 0, extra = {}) => {
    if (kind === "crow") {
      // it is in the air all along, so it sets off far enough away to meet the cat at x
      const pace = Math.max(START_SPEED, w.pace);
      const away = Math.max(0, x - w.x);
      const at = x + (away / pace) * CROW_SPEED;
      w.things.push({
        kind,
        x: at,
        y: heightOf(extra, at - w.x),
        vx: -CROW_SPEED,
        got: false,
        ...extra,
      });
    } else w.things.push({ kind, x, y, vx: 0, got: false, ...extra });
  };

/** a calm stretch: nothing to hit, and a trail of commits along the ground and over two jumps */
function trail(put: Put, x: number, pace: number) {
  const hop = pace * 0.66;
  const flat = 22;
  const long = 2 * (hop + flat);
  for (let d = 0; d < long; d += 8) {
    const k = (d % (hop + flat)) - flat;
    const up = k > 0 ? 4 * (k / hop) * (1 - k / hop) : 0;
    put("bit", x + d, 4 + Math.round(up * 22));
  }
  return long;
}

/** Lay the course up to `to`, in waves. While it builds up there is room to land and see the next thing; in a rush there is
 * only just; then it is calm. Each wave's build-up is a little tighter and its rush a little longer. */
function lay(w: World, to: number) {
  const put = putter(w);
  while (w.next < to) {
    const pace = Math.max(START_SPEED, w.pace);
    if (w.left === 0) {
      if (w.part === "build") {
        w.part = "rush";
        w.left = 3 + Math.min(3, w.wave);
      } else if (w.part === "rush") {
        w.part = "calm";
        w.left = 1;
      } else {
        w.part = "build";
        w.wave++;
        w.left = 3 + Math.floor(w.rand() * 3);
      }
    }
    w.left--;
    if (w.part === "calm") {
      w.next += trail(put, w.next, pace) + pace * 0.6;
      continue;
    }
    const rush = w.part === "rush";
    const not = w.recent.slice(rush ? -2 : -3);
    const open = GROUPS.map((g, i) => ({ g, i })).filter(
      ({ g, i }) => g.from <= w.wave && (!rush || g.rush) && !not.includes(i),
    );
    const { g, i } = open[Math.floor(w.rand() * open.length)];
    w.recent = [...w.recent.slice(-2), i];
    const gap = rush
      ? 0.6 + w.rand() * 0.12
      : Math.max(0.74, 0.9 - w.wave * 0.03) + w.rand() * 0.4;
    w.next += g.lay(put, w.next, w.rand) + pace * gap;
  }
}

/** the score: every commit is one more day on the streak */
export const day = (w: World) => 1 + Math.floor(w.x / DAY) + w.bits;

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
  w.pace = Math.min(
    top,
    w.pace + (w.pace < START_SPEED ? WAKE_GAIN : GAIN) * dt,
  );
  // into the zoomies and out of them over a quarter of a second
  const boost = w.speed / w.pace - 1;
  const want = w.zoom > 0 ? ZOOM_SPEED : 0;
  const most = ZOOM_SPEED * 4 * dt;
  w.speed =
    w.pace * (1 + boost + Math.min(most, Math.max(-most, want - boost)));
  const fromX = w.x;
  w.x += w.speed * dt;
  lay(w, w.x + view + 60);
  const tell = (
    what: Happening["what"],
    x: number,
    y: number,
    n = 0,
    kind?: Kind,
  ) => w.happened.push({ what, x, y, n, kind });
  /** commits, double during the zoomies; otherwise they fill the week, and `fill` is by how much */
  const earn = (n: number, fill = n) => {
    if (w.zoom > 0) {
      w.bits += n * 2;
      return n * 2;
    }
    w.bits += n;
    w.week = Math.min(FULL, w.week + fill);
    return n;
  };

  w.safe = Math.max(0, w.safe - dt);
  if (w.zoom > 0) {
    w.zoom -= dt;
    if (w.zoom <= 0) {
      // whatever it is in the middle of, it gets out of
      w.zoom = 0;
      w.safe = SAFE;
      tell("calm", w.x, w.y);
    }
  } else if (w.week >= FULL) {
    w.week = 0;
    w.zoom = ZOOM;
    tell("zoom", w.x, w.y);
  }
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
    const ahead = o.x - w.x;
    if (o.cue !== undefined) o.cue += dt;
    else if (
      (o.low || o.driver) &&
      !o.got &&
      ahead < Math.min(view - 8, w.pace * 1.5)
    ) {
      o.cue = 0;
      tell(o.low ? "caw" : "honk", o.x, o.y);
    }
    if (o.driver && o.cue !== undefined) {
      const moving =
        o.cue > HONK &&
        ahead > -30 &&
        (o.driver === "go" || o.cue < HONK + 0.12);
      o.vx = moving ? -CAB_SPEED : 0;
    }
    o.x += o.vx * dt;
    if (o.kind === "crow") o.y = heightOf(o, o.x - w.x);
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
      const worth = CHAIN[Math.min(w.chain, CHAIN.length - 1)];
      w.chain++;
      // a bounce fills the week three times as fast as picking squares up
      const n = earn(worth, worth * 3);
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
        tell("open", o.x, o.y, earn(PARCEL_BITS));
      }
    }

  // the ground, or the top of what's below
  let floor = 0;
  for (const o of w.things) {
    if (o.got) continue;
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
        tell("bit", o.x, o.y, earn(1));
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
      if (w.zoom > 0) {
        o.got = true;
        tell("bash", o.x, o.y, earn(BASH_BITS), o.kind);
        break;
      }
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
