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
let shown: () => void = () => {};
let still = false;
let motion: () => void = () => {};
let hidden = false;

const canvas = (note = false) => {
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (_, key) => () => {
      if (note && key === "drawImage") drawn.add(now);
    },
    set: () => true,
  });
  return { width: 1, height: 1, style: {}, getContext: () => ctx };
};

beforeEach(() => {
  now = 0;
  asked = null;
  frames = 0;
  naps = new Map();
  drawn = new Set();
  still = false;
  hidden = false;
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
    ResizeObserver: watcher,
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
      get hidden() {
        return hidden;
      },
      addEventListener: (_: string, fn: () => void) => {
        shown = fn;
      },
      removeEventListener() {},
    },
    window: {
      setTimeout,
      dispatchEvent() {},
      matchMedia: () => ({
        get matches() {
          return still;
        },
        addEventListener: (_: string, fn: () => void) => {
          motion = fn;
        },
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
const open = () => {
  const host = {
    clientWidth: 120,
    clientHeight: 480,
    dataset: {},
    querySelector: () => null,
    toggleAttribute() {},
  } as unknown as HTMLElement;
  const run = createRun(canvas(true) as unknown as HTMLCanvasElement, host, {
    onCount() {},
    onOver() {},
  });
  seen(true);
  return run;
};

test("asleep, the band draws 15 times a second and asks only for the frames it draws", () => {
  open();
  pass(8);
  expect(count(120)).toEqual({ frames: 30, drawn: 30 });
});

test("Play starts on the next frame, whenever it is pressed, and runs at 60", () => {
  for (const after of [8, 9, 10, 11]) {
    const run = open();
    pass(after);
    now += 3;
    run.start(1);
    expect(count(1).drawn).toBe(1);
    expect(count(30)).toEqual({ frames: 30, drawn: 30 });
    run.destroy();
    naps.clear();
  }
});

test("it stops off screen, in a hidden tab, under reduced motion and when it goes, and comes back", () => {
  const run = open();
  const rests = () => {
    pass(1);
    expect(count(60)).toEqual({ frames: 0, drawn: 0 });
    expect(naps.size).toBe(0);
  };
  const plays = () => {
    pass(8);
    expect(count(60).drawn).toBe(15);
  };
  plays();
  seen(false);
  rests();
  seen(true);
  plays();
  hidden = true;
  shown();
  rests();
  hidden = false;
  shown();
  plays();
  still = true;
  motion();
  rests();
  still = false;
  motion();
  plays();
  run.destroy();
  rests();
});
