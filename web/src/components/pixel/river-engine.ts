// Runs the hero scene: owns the canvas, the scene's clock and the frame rate. Bundled on its own (river-bundle.ts) and
// loaded as a worker, so drawing never competes with the page; where a browser can't hand a canvas to a worker, the page
// loads the same file as a script and runs it there. river-boot.ts is the other end of the messages.
import { createRenderer, type Renderer } from "./river-render";
import type { Geo } from "./river-scene";
import { lightTextRatio } from "./sky-model";
import { CYCLE, START } from "./sky-phase";

export type ToRiver =
  | {
      type: "init";
      canvas: OffscreenCanvas | HTMLCanvasElement;
      geo: Geo;
      run: boolean;
      /** reduced motion: one still daytime frame */
      still: boolean;
      /** a phone or tablet: a calmer frame rate */
      touch: boolean;
      /** a moment of the day to stay at (`?sky=`), or null for the loop */
      pinned: number | null;
      /** the page already shows light text */
      dark: boolean;
    }
  | { type: "geo"; geo: Geo }
  | { type: "run"; run: boolean }
  /** the run at the foot of the page turned the day: carry on from here */
  | { type: "hour"; u: number }
  | { type: "still"; still: boolean };
export type FromRiver =
  /** a frame of this size is on the canvas */
  | { type: "drawn"; width: number; height: number }
  /** text over the sky should be light (or ink); instant on the first frame */
  | { type: "dark"; dark: boolean; instant: boolean }
  /** the moment of the day on show */
  | { type: "hour"; u: number }
  /** no 2d canvas here: the page should run the scene itself */
  | { type: "failed" };

/** ms between frames. Nothing in the scene moves more than about 3 cells a second, so more would show nothing new */
const EVERY = 66;
const EVERY_TOUCH = 100;
/** a slow device spends at most 40% of one core here: the gap stretches with the cost of a frame, up to 5 a second */
const SHARE = 2.5;
const SLOWEST = 200;
/** the hour is told in steps this small: a third of a second of the loop */
const TELL = 0.002;

export function createEngine(post: (m: FromRiver) => void) {
  let canvas: OffscreenCanvas | HTMLCanvasElement | null = null;
  let ctx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null =
    null;
  let R: Renderer | null = null;
  let img: ImageData | null = null;
  let next: Geo | null = null;
  let run = false;
  let still = false;
  let pinned: number | null = null;
  let dark = false;
  let toldDark = false;
  let every = EVERY;
  let cost = 0;
  let count = 0;
  let timer = 0;
  // the scene's own clock: it only runs while the scene does, so coming back after scrolling away picks up where it was
  let ran = 0;
  let since = 0;
  /** the hour the clock counts from, and the one a still scene shows */
  let start = START;
  let rest = 0.3;
  let told = -1;
  const seconds = () => (ran + (run ? performance.now() - since : 0)) / 1000;

  function draw(upper: boolean) {
    if (!R || !ctx || !img) return;
    const t = still ? 0 : seconds();
    const u = pinned ?? (still ? rest : (start + t / CYCLE) % 1);
    if (Math.abs(u - told) >= TELL) {
      told = u;
      post({ type: "hour", u });
    }
    for (const [from, to] of R.frame({ u, t, upper }))
      ctx.putImageData(img, 0, 0, 0, from, R.width, to - from);
    // white text when it reads better than ink over the sky actually behind it, with a margin so it never flickers
    const ratio = lightTextRatio(u);
    const now = dark ? ratio > 0.88 : ratio > 1.14;
    if (now !== dark || !toldDark) {
      dark = now;
      post({ type: "dark", dark, instant: !toldDark });
      toldDark = true;
    }
  }

  function build() {
    if (!next || !canvas) return;
    R = createRenderer(next);
    next = null;
    canvas.width = R.width;
    canvas.height = R.height;
    img = new ImageData(new Uint8ClampedArray(R.out.buffer), R.width, R.height);
    draw(true);
    post({ type: "drawn", width: R.width, height: R.height });
  }

  function tick() {
    timer = 0;
    if (!run) return;
    const from = performance.now();
    if (next) build();
    else {
      draw(count++ % 2 === 0);
      cost += (performance.now() - from - cost) * 0.1;
    }
    const gap = Math.max(every, Math.min(SLOWEST, cost * SHARE));
    timer = setTimeout(
      tick,
      Math.max(4, gap - (performance.now() - from)),
    ) as unknown as number;
  }

  function setRun(to: boolean) {
    if (to === run) return;
    if (to) since = performance.now();
    else ran += performance.now() - since;
    run = to;
    if (run && !timer) tick();
  }

  return {
    receive(m: ToRiver) {
      if (m.type === "init") {
        canvas = m.canvas;
        // the frame is made on the CPU, so the canvas stays there too: a put is a copy, uploaded once per frame
        ctx = canvas.getContext("2d", { willReadFrequently: true }) as
          | OffscreenCanvasRenderingContext2D
          | CanvasRenderingContext2D
          | null;
        if (!ctx) {
          post({ type: "failed" });
          return;
        }
        still = m.still;
        pinned = m.pinned;
        dark = m.dark;
        every = m.touch ? EVERY_TOUCH : EVERY;
        next = m.geo;
        build();
        setRun(m.run && !still);
      } else if (m.type === "geo") {
        // a window being dragged sends many sizes: the running loop takes the latest; a resting scene draws it now
        next = m.geo;
        if (!run) build();
      } else if (m.type === "hour") {
        start = (((m.u - seconds() / CYCLE) % 1) + 1) % 1;
        rest = m.u;
        told = m.u;
        if (!run) draw(true);
      } else if (m.type === "still") {
        still = m.still;
        if (still) setRun(false);
        draw(true);
      } else setRun(m.run && !still);
    },
    stop() {
      setRun(false);
      if (timer) clearTimeout(timer);
      timer = 0;
      R = null;
    },
  };
}
export type Engine = ReturnType<typeof createEngine>;
