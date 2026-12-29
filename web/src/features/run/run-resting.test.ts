import { afterEach, beforeEach, expect, test } from "bun:test";
import { createRun } from "./run-game";

// A screen that refreshes 60 times a second, with a clock and timers moved by hand, and a canvas that only notes when a
// picture is drawn.
const FRAME = 1000 / 60;
const real = { ...globalThis, now: performance.now };
let now = 0;
let asked: ((t: number) => void) | null = null;
let frames = 0;
let naps = new Map<number, { at: number; fn: () => void }>();
let drawn = new Set<number>();
let seen: (on: boolean) => void = () => {};
let resized: () => void = () => {};
/** when the scene was built, by the clock: building it is what gives the canvas its size */
let built: number[] = [];
/** what a jump kicks up, and whether any was drawn */
const DUST = "#fff6e4";
let dust = false;

const canvas = (note = false) => {
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (_, key) => () => {
      if (note && key === "drawImage") drawn.add(now);
    },
    set: (_, key, value) => {
      if (note && key === "fillStyle" && value === DUST) dust = true;
      return true;
    },
  });
  return {
    get width() {
      return 1;
    },
    set width(_) {
      if (note) built.push(now);
    },
    height: 1,
    style: {},
    getContext: () => ctx,
  };
};

beforeEach(() => {
  now = 0;
  asked = null;
  frames = 0;
  naps = new Map();
  drawn = new Set();
  built = [];
  dust = false;
  let id = 0;
  performance.now = () => now;
  const setTimeout = (fn: () => void, ms = 0) => {
    naps.set(++id, { at: now + ms, fn });
    return id;
  };
  const watcher = class {
    observe() {}
    disconnect() {}
  };
  Object.assign(globalThis, {
    setTimeout,
    clearTimeout: (n: number) => naps.delete(n),
    requestAnimationFrame: (fn: (t: number) => void) => {
      frames++;
      asked = fn;
      return 1;
    },
    cancelAnimationFrame: () => {
      asked = null;
    },
    getComputedStyle: () => ({ getPropertyValue: () => "" }),
    ResizeObserver: class extends watcher {
      constructor(fn: () => void) {
        super();
        resized = fn;
      }
    },
    ImageData: class {
      data: Uint8ClampedArray;
      constructor(w: number, h: number) {
        this.data = new Uint8ClampedArray(w * h * 4);
      }
    },
    IntersectionObserver: class extends watcher {
      constructor(fn: (e: { isIntersecting: boolean }[]) => void) {
        super();
        seen = (on) => fn([{ isIntersecting: on }]);
      }
    },
    document: {
      createElement: () => canvas(),
      hidden: false,
      addEventListener() {},
      removeEventListener() {},
    },
    window: {
      setTimeout,
      dispatchEvent() {},
      matchMedia: () => ({
        matches: false,
        addEventListener() {},
        removeEventListener() {},
      }),
    },
  });
});
afterEach(() => {
  performance.now = real.now;
  for (const name of [
    "setTimeout",
    "clearTimeout",
    "requestAnimationFrame",
    "cancelAnimationFrame",
    "getComputedStyle",
    "ResizeObserver",
    "ImageData",
    "IntersectionObserver",
    "document",
    "window",
  ] as const)
    Object.assign(globalThis, { [name]: real[name] });
});

/** lets the time pass: timers when they are due, and the frame that was asked for at each refresh */
const pass = (refreshes: number) => {
  const from = Math.round(now / FRAME);
  for (let i = 1; i <= refreshes; i++) {
    const refresh = (from + i) * FRAME;
    for (const [id, nap] of [...naps].sort((a, b) => a[1].at - b[1].at))
      if (nap.at < refresh && naps.delete(id)) {
        now = Math.max(now, nap.at);
        nap.fn();
      }
    now = refresh;
    const frame = asked;
    asked = null;
    frame?.(now);
  }
};
/** how many frames were asked for and how many pictures drawn while it passed */
const count = (refreshes: number) => {
  frames = 0;
  drawn.clear();
  pass(refreshes);
  return { frames, drawn: drawn.size };
};
/** a narrow band, off screen until `seen`, and what a player hears back from it */
const load = (width = 120) => {
  const size = { clientWidth: width, clientHeight: 480 };
  const over: number[] = [];
  const host = Object.assign(size, {
    dataset: {},
    querySelector: () => null,
    toggleAttribute() {},
  });
  const run = createRun(
    canvas(true) as unknown as HTMLCanvasElement,
    host as unknown as HTMLElement,
    { onCount() {}, onOver: (day) => over.push(day) },
  );
  const resize = (width: number, height = size.clientHeight) => {
    size.clientWidth = width;
    size.clientHeight = height;
    resized();
  };
  return { run, resize, over };
};
const open = () => {
  const band = load();
  seen(true);
  return band;
};
/** nobody jumps, so the first thing in the way ends it. Says after how many frames */
const crash = (
  { run, over }: ReturnType<typeof open>,
  meanwhile: (frame: number) => void = () => {},
) => {
  run.start(1);
  const runs = over.length;
  let frame = 0;
  while (frame < 1800 && over.length === runs) {
    pass(1);
    meanwhile(++frame);
  }
  expect(over.length).toBe(runs + 1);
  return frame;
};

test("after a crash it draws every frame while the cat is hurt, then 15 a second", () => {
  const band = open();
  crash(band);
  expect(count(45).drawn).toBe(45);
  pass(12);
  expect(count(120).drawn).toBe(30);
});

test("Run again draws on the next frame, whenever it is pressed, runs at 60 and keeps the first tap", () => {
  const band = open();
  const { run } = band;
  for (const after of [90, 91, 92, 93]) {
    crash(band);
    pass(after);
    now += 3;
    dust = false;
    run.start(1);
    run.jump(true);
    expect(count(1).drawn).toBe(1);
    expect(dust).toBe(true);
    expect(count(30).drawn).toBe(30);
  }
});

test("a drag of the window builds the scene once, when it stops", () => {
  const { resize } = open();
  expect(built).toEqual([0]);
  for (let i = 1; i <= 40; i++) {
    resize(120 + i * 4);
    pass(1);
  }
  const stopped = now;
  expect(built.length).toBe(1);
  pass(30);
  expect(built.length).toBe(2);
  expect(built[1] - stopped).toBeGreaterThan(120);
  expect(built[1] - stopped).toBeLessThan(170);
});

test("a size that comes back before the wait is over builds nothing", () => {
  const { resize } = open();
  resize(120, 560);
  pass(3);
  resize(120, 480);
  pass(30);
  expect(built.length).toBe(1);
});

test("off screen a new size waits, and is built once as the band comes back", () => {
  const { resize } = load();
  resize(160);
  resize(240);
  pass(60);
  expect(built.length).toBe(1);
  seen(true);
  expect(built.length).toBe(2);
  // it left in the middle of a change
  resize(120);
  seen(false);
  pass(60);
  expect(built.length).toBe(2);
  seen(true);
  pass(60);
  expect(built.length).toBe(3);
});

test("a new size in the middle of a run is drawn once and leaves the run as it was", () => {
  const band = open();
  crash(band);
  const undisturbed = crash(band);
  const frames = crash(band, (frame) => {
    // an address bar on its way out: taller for a few frames
    if (frame >= 10 && frame < 16) band.resize(120, 500 + frame * 8);
  });
  expect(built.length).toBe(2);
  // the frames don't always hold the same number of steps
  expect(Math.abs(frames - undisturbed)).toBeLessThanOrEqual(1);
  expect(band.over[2]).toBe(band.over[1]);
});

test("a band with no size yet is built as soon as it has one, and one that is gone builds nothing", () => {
  const { run, resize } = load(0);
  expect(built.length).toBe(0);
  resize(120);
  expect(built.length).toBe(1);
  seen(true);
  resize(0, 0);
  pass(30);
  expect(built.length).toBe(1);
  resize(240, 480);
  run.destroy();
  pass(30);
  expect(built.length).toBe(1);
});
