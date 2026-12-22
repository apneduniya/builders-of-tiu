// What the footer's heart does (heart-body.ts draws it). It stands on springs: poses pull at them, taps kick them, and
// hops are real jumps under gravity, so no two look quite the same. It blinks, looks at a pointer that comes near, and
// answers a tap; five quick taps make it dizzy. It asks for frames only while something moves.
import { drawHeart, type Look, N, type Pose } from "./heart-body";

const GRAVITY = N * 14;
/** the pointer counts within this many CSS px, for this many seconds after it last moved */
const NEAR = 320;
const RECENT = 3;

class Spring {
  x = 0;
  v = 0;
  private c: number;
  constructor(
    private k: number,
    damping: number,
  ) {
    this.c = 2 * damping * Math.sqrt(k);
  }
  step(to: number, dt: number) {
    this.v += (-this.k * (this.x - to) - this.c * this.v) * dt;
    this.x += this.v * dt;
  }
  /** how far from resting at `to` */
  unrest(to: number) {
    return Math.abs(this.x - to) + Math.abs(this.v) * 0.05;
  }
  stop(to = 0) {
    this.x = to;
    this.v = 0;
  }
}

type Aim = {
  squash: number;
  lean: number;
  turn: number;
  /** a turn that is followed exactly, not sprung */
  whirl: number | null;
  dx: number;
  gazeY: number;
  look: Look;
  /** may blink and look around */
  free: boolean;
};
type Reaction = {
  lasts: number;
  start?: (h: Heart) => void;
  pose: (t: number, aim: Aim, h: Heart, dir: number) => void;
};
const { sin, abs, PI } = Math;
const ease = (t: number) => t * t * (3 - 2 * t);

const TAPS = {
  boing: {
    lasts: 0.85,
    start: (h) => h.hop(1.7),
    pose: (_, a, h) => {
      a.look = h.inAir ? "big" : "happy";
    },
  },
  wobble: {
    lasts: 0.7,
    pose: (t, a) => {
      const k = 1 - t / 0.7;
      a.lean = 0.26 * sin(t * 20) * k;
      a.squash = 0.13 * sin(t * 20 + 1.5) * k;
      a.dx = 0.8 * sin(t * 20) * k;
      a.look = "happy";
    },
  },
  squish: {
    lasts: 0.75,
    pose: (t, a, h) => {
      if (t < 0.22) {
        a.squash = 0.26;
        a.look = "closed";
        return;
      }
      a.look = "big";
      h.once(() => {
        h.kick(-5);
        h.hop(0.6);
      });
    },
  },
  spin: {
    lasts: 0.8,
    start: (h) => h.hop(0.5),
    pose: (t, a, _, dir) => {
      a.whirl = ease(Math.min(1, t / 0.7)) * 2 * PI * (dir < 0 ? -1 : 1);
      a.free = false;
    },
  },
  love: {
    lasts: 0.9,
    start: (h) => h.hop(0.5),
    pose: (t, a) => {
      a.look = "happy";
      a.lean = 0.12 * sin(t * 12) * (1 - t / 0.9);
    },
  },
} satisfies Record<string, Reaction>;
const DIZZY: Reaction = {
  lasts: 1.8,
  pose: (t, a) => {
    const k = 1 - t / 1.8;
    a.look = "dizzy";
    a.free = false;
    a.lean = 0.28 * sin(t * 6) * k;
    a.dx = 2.2 * sin(t * 6 - 1) * k;
    a.turn = 0.5 * sin(t * 6 + 1) * k;
    a.squash = 0.06 * k;
  },
};
export type Tap = keyof typeof TAPS;
const NAMES = Object.keys(TAPS) as Tap[];

export class Heart {
  inAir = false;
  private squash = new Spring(320, 0.55);
  private lean = new Spring(200, 0.6);
  private gazeX = new Spring(500, 1);
  private gazeY = new Spring(500, 1);
  private dx = new Spring(500, 0.35);
  private turn = new Spring(90, 0.8);
  private y = 0;
  private vy = 0;
  private jump = 0;
  private crouch = 0;
  private height = 0;
  private now = 0;
  private blinkAt: number;
  private settleAt: number;
  private doing: (Reaction & { t: number; dir: number; done: boolean }) | null =
    null;
  private last: Tap | null = null;
  private taps: number[] = [];
  private spirit: number;

  constructor(
    /** where the pointer is from its middle, in CSS px, if it moved lately */
    private pointer: () => { x: number; y: number } | null,
    private random: () => number = Math.random,
    public still = false,
  ) {
    this.spirit = 0.85 + random() * 0.35;
    this.blinkAt = 1 + random() * 7;
    this.settleAt = 6 + random() * 14;
  }

  kick(v: number) {
    if (!this.still) this.squash.v += v;
  }
  hop(k: number) {
    if (this.still || this.inAir || this.crouch > 0) return;
    this.crouch = 0.07;
    this.height = k * this.spirit * N * 0.2;
  }
  once(fn: () => void) {
    if (!this.doing || this.doing.done) return;
    this.doing.done = true;
    fn();
  }
  /** `dir` is which side was hit, -1 to 1 */
  tap(dir = 0, pick?: Tap) {
    this.taps = this.taps.filter((t) => this.now - t < 2.6);
    this.taps.push(this.now);
    if (this.taps.length >= 5 && !pick) {
      this.taps = [];
      this.start(DIZZY, dir);
      return "dizzy";
    }
    const others = NAMES.filter((n) => n !== this.last);
    const name =
      pick ?? others[Math.floor(this.random() * others.length)] ?? "boing";
    this.last = name;
    this.start(TAPS[name], dir);
    return name;
  }
  private start(r: Reaction, dir: number) {
    this.doing = { ...r, t: 0, dir, done: false };
    r.start?.(this);
  }

  /** moves on by `dt` seconds; says how it looks now and whether anything still moves */
  step(dt: number): { pose: Pose; busy: boolean } {
    this.now += dt;
    const aim: Aim = {
      squash: 0,
      lean: 0,
      turn: 0,
      whirl: null,
      dx: 0,
      gazeY: 0,
      look: "open",
      free: true,
    };
    let gazeX = 0;
    if (this.now > this.settleAt) {
      this.settleAt = this.now + 10 + this.random() * 10;
      this.kick(1.3);
    }
    if (this.doing) {
      this.doing.t += dt;
      if (this.doing.t >= this.doing.lasts) this.doing = null;
      else this.doing.pose(this.doing.t, aim, this, this.doing.dir);
    }
    const at = aim.free ? this.pointer() : null;
    if (at && Math.hypot(at.x, at.y) < NEAR) {
      if (abs(at.x) > 24) gazeX = Math.sign(at.x);
      if (abs(at.y) > 60) aim.gazeY = Math.sign(at.y);
    }
    let blinking = false;
    if (aim.free && (aim.look === "open" || aim.look === "big")) {
      const t = this.now - this.blinkAt;
      blinking = t >= -0.1;
      if (t >= 0.17) this.blinkAt = this.now + 4 + this.random() * 4;
      else if (t >= 0) aim.look = t >= 0.05 && t < 0.12 ? "closed" : "blink";
    }

    if (this.still) {
      for (const s of [this.squash, this.lean, this.dx, this.turn]) s.stop();
      this.gazeX.stop(gazeX);
      this.gazeY.stop(aim.gazeY);
      this.y = 0;
      this.inAir = false;
      this.crouch = 0;
    } else this.move(dt, aim, gazeX);

    const whirling = aim.whirl !== null;
    const unrest =
      this.squash.unrest(aim.squash) +
      this.lean.unrest(aim.lean) +
      this.dx.unrest(aim.dx) +
      (whirling ? 1 : this.turn.unrest(aim.turn)) +
      this.gazeX.unrest(gazeX) +
      this.gazeY.unrest(aim.gazeY);
    return {
      pose: {
        squash: this.squash.x,
        lean: this.lean.x,
        turn: this.turn.x,
        dx: this.dx.x,
        dy: this.y,
        gazeX: this.gazeX.x,
        gazeY: this.gazeY.x,
        look: aim.look,
        spin: Math.round(this.now * 6) % 8,
      },
      busy:
        this.doing !== null ||
        this.inAir ||
        this.crouch > 0 ||
        blinking ||
        (!this.still && unrest > 0.004),
    };
  }

  /** springs and gravity, in small even steps so a slow frame can't upset them */
  private move(dt: number, aim: Aim, gazeX: number) {
    for (let left = dt; left > 1e-6; left -= 1 / 240) {
      const s = Math.min(1 / 240, left);
      let squash = aim.squash;
      if (this.crouch > 0) {
        squash += 0.1;
        this.crouch -= s;
        if (this.crouch <= 0) {
          this.inAir = true;
          this.jump = Math.sqrt(2 * GRAVITY * this.height);
          this.vy = -this.jump;
          this.squash.v -= 2.5;
        }
      }
      if (this.inAir) {
        this.vy += GRAVITY * s;
        this.y += this.vy * s;
        squash -= 0.06 * Math.min(1, abs(this.vy) / (this.jump || 1));
        if (this.y >= 0 && this.vy > 0) {
          this.y = 0;
          this.inAir = false;
          this.squash.v += Math.min(3, this.vy * 0.08);
        }
      }
      this.squash.step(squash, s);
      this.lean.step(aim.lean, s);
      this.gazeX.step(gazeX, s);
      this.gazeY.step(aim.gazeY, s);
      this.dx.step(aim.dx, s);
      if (aim.whirl === null) this.turn.step(aim.turn, s);
      else this.turn.stop(Math.atan2(sin(aim.whirl), Math.cos(aim.whirl)));
    }
  }
}

/** brings the drawing in `svg` to life; returns how to stop it */
export function enliven(svg: SVGSVGElement) {
  const [body, eyes] = svg.querySelectorAll("path");
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  const seen = { x: 0, y: 0, at: Number.NEGATIVE_INFINITY };
  let middle: { x: number; y: number } | null = null;
  const centre = () => {
    if (!middle) {
      const r = svg.getBoundingClientRect();
      middle = { x: r.left + r.width / 2, y: r.top + r.height * 0.45 };
    }
    return middle;
  };
  const heart = new Heart(
    () => {
      if (performance.now() - seen.at > RECENT * 1000) return null;
      const c = centre();
      return { x: seen.x - c.x, y: seen.y - c.y };
    },
    Math.random,
    calm.matches,
  );

  let raf = 0;
  let timer = 0;
  let last = 0;
  let onScreen = false;
  const frame = (now: number) => {
    raf = 0;
    if (!onScreen || document.hidden) {
      last = 0;
      return;
    }
    const { pose, busy } = heart.step(
      last ? Math.min(0.25, (now - last) / 1000) : 1 / 60,
    );
    last = now;
    const d = drawHeart(pose);
    if (body.getAttribute("d") !== d.body) body.setAttribute("d", d.body);
    if (eyes.getAttribute("d") !== d.eyes) eyes.setAttribute("d", d.eyes);
    // at rest it only needs to notice when the next blink is due
    if (busy) raf = requestAnimationFrame(frame);
    else timer = window.setTimeout(wake, 100);
  };
  const wake = () => {
    window.clearTimeout(timer);
    timer = 0;
    if (!raf && onScreen && !document.hidden)
      raf = requestAnimationFrame(frame);
  };

  const stop = new AbortController();
  const on = { passive: true, signal: stop.signal };
  const look = (e: PointerEvent) => {
    seen.x = e.clientX;
    seen.y = e.clientY;
    seen.at = performance.now();
    if (timer) wake();
  };
  const moved = () => {
    middle = null;
  };
  window.addEventListener("pointermove", look, on);
  window.addEventListener("pointerdown", look, on);
  window.addEventListener("scroll", moved, { ...on, capture: true });
  window.addEventListener("resize", moved, on);
  document.addEventListener("visibilitychange", wake, on);
  calm.addEventListener(
    "change",
    () => {
      heart.still = calm.matches;
      wake();
    },
    on,
  );
  svg.addEventListener(
    "click",
    (e) => {
      const dir = (e.clientX - centre().x) / 40;
      heart.tap(Math.min(1, Math.max(-1, dir)));
      wake();
    },
    on,
  );
  const sight = new IntersectionObserver(([e]) => {
    onScreen = e.isIntersecting;
    middle = null;
    wake();
  });
  sight.observe(svg);
  return () => {
    stop.abort();
    sight.disconnect();
    window.clearTimeout(timer);
    cancelAnimationFrame(raf);
  };
}
