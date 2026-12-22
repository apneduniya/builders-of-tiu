// The activity card's cat, awake (DESIGN.md, "The cat has a life"). Asleep it is the server's drawing and costs nothing;
// this takes over when someone hovers, pets, pokes or picks it up, and hands back when it lies down again. Loaded by
// cat-wakes.tsx when the card is near the screen.
import { landing, landsOnLedge, patience, strokes } from "./cat-mind";
import { ACTS, type Act, INK, type Pose } from "./cat-poses";

const CELL = 4;
// the canvas, in cells, and the cell in it the cat's feet stand on
const COLS = 44;
const ROWS = 42;
const MID = 22;
const FOOT = 34;

/** what the pointer can touch, in px: the body, never the air around it or what hangs over the card */
const BOX: Partial<Record<Act | "sleep", [number, number]>> = {
  sleep: [120, 48],
  peek: [120, 48],
  purr: [120, 48],
  held: [72, 112],
  walk: [104, 64],
  stand: [104, 64],
  yawn: [104, 56],
  crouch: [104, 56],
  splat: [112, 40],
};
const SIT_BOX: [number, number] = [72, 72];

const WALK = 88; // px a second
const GRAVITY = 2600;

const LINES = {
  peek: ["Five more minutes.", "Not now. Dreaming.", "Is it Monday?"],
  purr: ["Prrrr."],
  wake: ["Oh, hello.", "Hm? Hello.", "I'm up, I'm up."],
  wave: ["Hi!", "Hello again."],
  happy: ["Right there.", "Don't stop."],
  cross: ["I was asleep.", "Stop poking.", "That's enough."],
  held: ["Put me down!", "Hey! I was asleep.", "Not again."],
  high: ["Too high! Too high!"],
  hard: ["Hmph.", "Rude."],
  hurt: ["That hurt."],
  awake: ["You ship, I nap.", "Good spot, this.", "Who's on top today?"],
  bed: ["Back to bed."],
};

/** one thing it does. It ends after `ms`, or when `go` says it is there. */
type Step = {
  act: Act;
  ms?: number;
  say?: keyof typeof LINES;
  start?: () => void;
  go?: (dt: number, t: number) => boolean;
};

const pick = (a: number, b: number) => a + Math.random() * (b - a);
const snap = (v: number) => Math.round(v / CELL) * CELL;

/**
 * @param root an empty element in the card, for the cat and its speech
 * @param drawn the sleeping cat's drawing: its bottom edge is the ledge, and it is where the cat lives
 */
export function wakeable(root: HTMLElement, drawn: HTMLElement): () => void {
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const body = document.createElement("button");
  body.type = "button";
  body.className = "px-cat-body";
  body.setAttribute("aria-label", "Wake the cat");
  const canvas = document.createElement("canvas");
  canvas.width = COLS;
  canvas.height = ROWS;
  canvas.hidden = true;
  body.append(canvas);
  const speech = document.createElement("p");
  speech.className = "px-cat-says";
  speech.setAttribute("role", "status");
  root.append(body, speech);
  const ctx = canvas.getContext("2d");

  // where its feet are: along its ledge from where it sleeps (home), or on the screen (away)
  let away = false;
  let x = 0;
  let y = 0;
  let facing = 1;

  let plan: Step[] = [];
  let step: Step | null = null;
  let t = 0; // ms into this step
  let raf = 0;
  let last = 0;
  let shown: Pose | null = null;
  let shownFacing = 1;
  let box = SIT_BOX;

  /** where it sleeps, on the screen */
  const home = () => {
    const r = drawn.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.bottom };
  };
  const ledge = () => {
    const card = root.getBoundingClientRect();
    return { left: card.left, right: card.right, y: home().y };
  };
  const homeInSight = () => {
    const h = home();
    return h.y > 72 && h.y < innerHeight - 8;
  };
  /** the farthest it may stand from its bed without stepping off the ledge */
  const along = (dx: number) => {
    const h = home().x;
    const l = ledge();
    return Math.min(
      Math.max(l.right - h - 40, 0),
      Math.max(Math.min(l.left - h + 40, 0), dx),
    );
  };

  function place() {
    const r = root.getBoundingClientRect();
    const h = home();
    // on the screen
    const sx = away ? x : h.x + snap(x);
    const sy = away ? y : h.y - y;
    // `fixed` counts from the window's left, `absolute` from the card's right edge, beside which it sleeps: when the card
    // changes width the cat is still in it before this runs again, and never pushes the page wide
    const ox = away ? 0 : r.right;
    const oy = away ? 0 : r.top;
    const from = (left: number, w: number) => left - ox + (away ? 0 : w);
    root.toggleAttribute("data-away", away);
    body.style.width = `${box[0]}px`;
    body.style.height = `${box[1]}px`;
    body.style.transform = `translate(${from(sx - box[0] / 2, box[0])}px, ${sy - oy - box[1]}px)`;
    if (!speech.textContent) return;
    // lying down, its head is to the left of its middle
    const mouth = sx - (step?.act === "peek" || step?.act === "purr" ? 32 : 0);
    const w = speech.getBoundingClientRect().width;
    const left = Math.min(innerWidth - w - 12, Math.max(12, mouth - w / 2));
    const gap = step?.act === "purr" ? 40 : 20; // a heart rises in between
    const top = Math.max(12, sy - box[1] - gap - speech.offsetHeight);
    speech.style.translate = `${from(Math.round(left), w)}px ${Math.round(top - oy)}px`;
    speech.style.setProperty(
      "--at",
      `${Math.min(w - 16, Math.max(8, snap(mouth - left)))}px`,
    );
  }

  const turn: Partial<Record<keyof typeof LINES, number>> = {};
  let hush = 0;
  function say(what: keyof typeof LINES, ms = 2200) {
    const lines = LINES[what];
    const i = turn[what] ?? Math.floor(Math.random() * lines.length);
    turn[what] = i + 1;
    clearTimeout(hush);
    speech.textContent = lines[i % lines.length];
    speech.dataset.on = "";
    hush = window.setTimeout(quiet, ms);
  }
  function quiet() {
    clearTimeout(hush);
    delete speech.dataset.on;
  }

  function draw(pose: Pose) {
    if (!ctx || (pose === shown && facing === shownFacing)) return;
    shown = pose;
    shownFacing = facing;
    ctx.clearRect(0, 0, COLS, ROWS);
    const { rows, foot, mid } = pose;
    const at = (cx: number, cy: number) => {
      const c = rows[cy]?.[cx];
      return c && c !== "." ? c : "";
    };
    for (let cy = -1; cy <= rows.length; cy++)
      for (let cx = -1; cx <= rows[0].length; cx++) {
        let c = at(cx, cy);
        if (!c) {
          const beside = at(cx - 1, cy) || at(cx + 1, cy);
          if (!beside && !at(cx, cy - 1) && !at(cx, cy + 1)) continue;
          if (cy === foot && !beside) continue; // the ground is the edge there
          c = "o";
        }
        ctx.fillStyle = INK[c];
        const dx = cx - mid;
        ctx.fillRect(MID + (facing < 0 ? -dx - 1 : dx), FOOT - foot + cy, 1, 1);
      }
  }

  function picture(act: Act, at: number): Pose {
    const frames = ACTS[act];
    if (still.matches) return frames[0].pose;
    let left = at % frames.reduce((n, f) => n + f.ms, 0);
    for (const f of frames) {
      if (left < f.ms) return f.pose;
      left -= f.ms;
    }
    return frames[0].pose;
  }

  /** drops whatever it was doing for this */
  function now(...steps: Step[]) {
    plan = steps;
    next();
    if (!raf) {
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }
  }
  function next() {
    step = plan.shift() ?? null;
    t = 0;
    if (!step) return sleep();
    step.start?.();
    box = BOX[step.act] ?? SIT_BOX;
    canvas.hidden = false;
    drawn.style.opacity = "0";
    // it always looks out of the page the way it was drawn, unless it is going somewhere
    if (!step.go && step.act !== "crouch") facing = 1;
    if (step.say) say(step.say);
    draw(picture(step.act, 0));
    place();
  }
  function tick(time: number) {
    raf = 0;
    const dt = Math.min(50, time - last);
    last = time;
    if (step) {
      t += dt;
      const over = step.go ? step.go(dt / 1000, t) : t >= (step.ms ?? 0);
      if (over) next();
      else {
        draw(picture(step.act, t));
        if (away || step.go) place();
      }
    }
    if (step) raf = requestAnimationFrame(tick);
  }
  /** back to the server's drawing; nothing runs until someone comes by */
  function sleep() {
    cancelAnimationFrame(raf);
    raf = 0;
    step = null;
    plan = [];
    away = false;
    x = y = 0;
    box = BOX.sleep ?? SIT_BOX;
    canvas.hidden = true;
    drawn.style.opacity = "";
    quiet();
    place();
  }

  /* ---- going places ---- */

  /** walks until its feet are at `to()`, in whichever measure it is standing in */
  const walk = (to: () => number, speed = WALK): Step => {
    let exact = 0;
    return {
      act: "walk",
      start: () => {
        exact = x;
        facing = to() < x ? -1 : 1;
      },
      go: (dt) => {
        const goal = to();
        exact += Math.sign(goal - exact) * speed * dt;
        const there = Math.abs(goal - exact) <= speed * dt;
        x = there ? goal : snap(exact);
        return there;
      },
    };
  };
  /** up from the foot of the window to its ledge, wherever the page has scrolled it to meanwhile */
  const leap = (): Step => {
    let from = { x: 0, y: 0 };
    let ms = 0;
    return {
      act: "leap",
      start: () => {
        from = { x, y };
        const h = home();
        facing = h.x < x ? -1 : 1;
        ms = 380 + Math.hypot(h.x - x, h.y - y) * 0.5;
      },
      go: (_, at) => {
        const k = Math.min(1, at / ms);
        const h = home();
        const rise = 48 + Math.max(0, from.y - h.y) * 0.15;
        x = snap(from.x + (h.x - from.x) * k);
        // quick off the ground, slow over the top
        const up = 1 - (1 - k) ** 2;
        y = snap(from.y + (h.y - from.y) * up - rise * 4 * k * (1 - k));
        if (k < 1) return false;
        away = false;
        x = y = 0;
        return true;
      },
    };
  };

  const toBed = (): Step[] => [
    walk(() => 0),
    { act: "doze", ms: 1700 },
    { act: "crouch", ms: 200, start: () => (facing = -1) },
  ];
  /** what it does with itself until it is asleep again */
  function settle(): Step[] {
    if (still.matches) return [];
    if (!away) {
      const stroll = Math.random() < 0.6;
      const spot = along(pick(-150, -70));
      return [
        { act: "sit", ms: pick(2600, 4200) },
        ...(stroll
          ? [walk(() => spot), { act: "sit", ms: 2900, say: "awake" } as Step]
          : []),
        ...toBed(),
      ];
    }
    const far = x > innerWidth / 2 ? -1 : 1;
    const spot = Math.min(
      innerWidth - 56,
      Math.max(56, x + far * pick(90, 240)),
    );
    return [
      { act: "sit", ms: pick(1800, 2600) },
      walk(() => spot),
      { act: "sit", ms: pick(1600, 2600) },
      { act: "stand", ms: 60, start: goHome },
    ];
  }
  /** by its ledge if that is on screen; otherwise out of the window's nearer side, and it is in bed when next seen */
  function goHome() {
    if (!homeInSight()) {
      const out = x < innerWidth / 2 ? -80 : innerWidth + 80;
      plan = [{ act: "sit", ms: 900, say: "bed" }, walk(() => out, WALK * 1.6)];
      return;
    }
    const h = home().x;
    const side = x < h ? -1 : 1;
    const run = Math.max(56, Math.min(innerWidth - 56, h + side * 150));
    plan = [
      ...(Math.abs(x - h) > 200 ? [walk(() => run)] : []),
      {
        act: "crouch",
        ms: 420,
        say: "bed",
        start: () => (facing = home().x < x ? -1 : 1),
      },
      leap(),
      { act: "sit", ms: 900 },
      ...toBed(),
    ];
  }

  /* ---- what people do to it ---- */

  const patient = patience();
  const petting = strokes();
  let dozing = 0; // a pointer resting on it, about to be noticed
  const airborne = () =>
    step?.act === "fall" || step?.act === "leap" || step?.act === "held";
  const asleep = () => !step || step.act === "peek" || step.act === "purr";

  function poke() {
    if (airborne()) return;
    clearTimeout(dozing);
    if (still.matches) {
      now({ act: "wave", ms: 2400, say: "wake" });
      return;
    }
    if (!patient(performance.now()))
      now({ act: "cross", ms: 2300, say: "cross" }, ...settle());
    else if (asleep())
      now(
        { act: "yawn", ms: 1080, start: quiet },
        { act: "wave", ms: 1500, say: "wake" },
        ...settle(),
      );
    else now({ act: "wave", ms: 1200, say: "wave" }, ...settle());
  }
  function pet() {
    if (airborne() || step?.act === "happy" || step?.act === "purr") return;
    clearTimeout(dozing);
    if (asleep()) now({ act: "purr", ms: 2600, say: "purr" });
    else now({ act: "happy", ms: 2040, say: "happy" }, ...settle());
  }

  type Press = { id: number; x: number; y: number; hold: number; up: boolean };
  let press: Press | null = null;

  /** held by the scruff: the pointer has it just under the ears */
  function carry(px: number, py: number) {
    x = Math.max(24, Math.min(innerWidth - 24, px));
    y = Math.max(112, Math.min(innerHeight, py + 96));
  }
  function lift(px: number, py: number) {
    if (!press) return;
    press.up = true;
    clearTimeout(dozing);
    let warned = false;
    now({
      act: "held",
      start: () => {
        away = true;
        carry(px, py);
        body.dataset.held = "";
        say("held");
      },
      go: (_, at) => {
        if (!warned && at > 1200 && y < innerHeight * 0.5) {
          warned = true;
          say("high");
        }
        return false;
      },
    });
  }
  function drop() {
    delete body.dataset.held;
    quiet();
    if (still.matches) return sleep();
    const from = y;
    const onLedge = landsOnLedge(x, y, ledge(), innerHeight);
    let speed = 0;
    now({
      act: "fall",
      go: (dt) => {
        const ground = onLedge ? home().y : innerHeight;
        speed += GRAVITY * dt;
        y = Math.min(ground, y + speed * dt);
        if (y < ground) return false;
        const how = landing(ground - from, innerHeight);
        if (onLedge) {
          away = false;
          x = along(x - home().x);
          y = 0;
        }
        plan = [
          ...(how === "soft" ? [] : [{ act: "splat", ms: 620 } as Step]),
          ...(how === "hurt"
            ? [{ act: "cry", ms: 3000, say: "hurt" } as Step]
            : how === "hard"
              ? [{ act: "cross", ms: 1800, say: "hard" } as Step]
              : []),
          ...settle(),
        ];
        return true;
      },
    });
  }

  const on = new AbortController();
  const { signal } = on;
  const HOVER = 350;
  body.addEventListener(
    "pointerenter",
    (e) => {
      if (e.pointerType === "touch" || step) return;
      // passing over it on the way to a link doesn't count
      dozing = window.setTimeout(() => {
        if (!step && !press) now({ act: "peek", ms: 2700, say: "peek" });
      }, HOVER);
    },
    { signal },
  );
  body.addEventListener(
    "pointerleave",
    () => {
      clearTimeout(dozing);
      petting.stop();
    },
    { signal },
  );
  body.addEventListener(
    "pointerdown",
    (e) => {
      if (e.button !== 0 || press) return;
      const { pointerId: id, clientX, clientY } = e;
      try {
        body.setPointerCapture(id);
      } catch {} // the pointer is already gone
      press = { id, x: clientX, y: clientY, hold: 0, up: false };
      petting.stop();
      // a finger holds to pick it up; a swipe that starts on the cat still scrolls the page
      if (e.pointerType === "touch")
        press.hold = window.setTimeout(() => lift(clientX, clientY), 220);
    },
    { signal },
  );
  body.addEventListener(
    "pointermove",
    (e) => {
      if (!press) {
        if (
          e.pointerType !== "touch" &&
          petting.move(e.clientX, e.clientY, performance.now())
        )
          pet();
        return;
      }
      if (e.pointerId !== press.id) return;
      if (press.up) return carry(e.clientX, e.clientY);
      const moved = Math.hypot(e.clientX - press.x, e.clientY - press.y);
      if (e.pointerType === "touch") {
        if (moved > 8) clearTimeout(press.hold);
      } else if (moved > 4) lift(e.clientX, e.clientY);
    },
    { signal },
  );
  const release = (e: PointerEvent) => {
    if (!press || e.pointerId !== press.id) return;
    const { up, hold } = press;
    clearTimeout(hold);
    press = null;
    if (up) drop();
    else if (e.type === "pointerup") poke();
  };
  body.addEventListener("pointerup", release, { signal });
  body.addEventListener("pointercancel", release, { signal });
  // Enter and Space; a pointer's own click was dealt with when it let go
  body.addEventListener("click", (e) => e.detail === 0 && poke(), { signal });
  body.addEventListener(
    "touchmove",
    (e) => {
      if (press?.up) e.preventDefault();
    },
    { signal, passive: false },
  );
  body.addEventListener(
    "contextmenu",
    (e) => {
      if (press) e.preventDefault(); // a long press on a phone
    },
    { signal },
  );
  window.addEventListener(
    "resize",
    () => {
      if (away) {
        x = Math.min(x, innerWidth - 24);
        if (
          step?.act !== "held" &&
          step?.act !== "fall" &&
          step?.act !== "leap"
        )
          y = innerHeight;
      }
      place();
    },
    { signal },
  );

  sleep();
  return () => {
    on.abort();
    cancelAnimationFrame(raf);
    clearTimeout(hush);
    clearTimeout(dozing);
    clearTimeout(press?.hold);
    drawn.style.opacity = "";
    body.remove();
    speech.remove();
  };
}
