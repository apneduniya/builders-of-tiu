// Pixel confetti for the one moment someone makes a profile theirs. Whole cells on the site's 4px grid, in colours the
// site already owns: GitHub's greens, LeetCode's amber and teal, the brick, the medal's gold and the blue of "you".
const COLOURS = [
  "#40c463",
  "#216e39",
  "#9be9a8",
  "#ffb700",
  "#1cbbba",
  "#c9573a",
  "#e6b73a",
  "#2f5bea",
];
const CELL = 4;
const LIFE = 3400;

type Bit = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  c: string;
  /** how fast it turns over: a piece edge-on is one cell thin */
  turn: number;
  phase: number;
};

/** Bursts up and out from a point on the screen, falls, and removes itself. Returns a way to stop early. */
export function confetti(x: number, y: number): () => void {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return () => {};
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};
  const w = Math.ceil(innerWidth / CELL);
  const h = Math.ceil(innerHeight / CELL);
  // one canvas pixel is one cell, so nothing can ever land between cells
  canvas.width = w;
  canvas.height = h;
  canvas.setAttribute("aria-hidden", "true");
  canvas.dataset.confetti = "";
  canvas.style.cssText = `position:fixed;left:0;top:0;width:${w * CELL}px;height:${h * CELL}px;pointer-events:none;image-rendering:pixelated;z-index:60`;
  document.body.append(canvas);

  const wide = Math.min(1, innerWidth / 1100);
  const bits: Bit[] = Array.from(
    { length: innerWidth < 640 ? 90 : 150 },
    () => {
      const side = Math.random() * 2 - 1;
      const long = Math.random() < 0.5;
      return {
        x: x / CELL + side * 8,
        y: y / CELL,
        vx: side * (40 + Math.random() * 90) * (0.45 + 0.55 * wide),
        vy: -(70 + Math.random() * 90),
        w: long ? 3 : 2,
        h: 2,
        c: COLOURS[Math.floor(Math.random() * COLOURS.length)]!,
        turn: 5 + Math.random() * 7,
        phase: Math.random() * 6.3,
      };
    },
  );

  let raf = 0;
  let last = performance.now();
  let age = 0;
  const stop = () => {
    cancelAnimationFrame(raf);
    canvas.remove();
  };
  const frame = (now: number) => {
    // a slow phone drops frames, not speed; a tab that was hidden carries on from where it was
    const gap = (now - last) / 1000;
    const dt = gap > 1 ? 0.02 : gap;
    last = now;
    age += dt * 1000;
    ctx.clearRect(0, 0, w, h);
    let left = 0;
    for (const b of bits) {
      b.vy = Math.min(b.vy + 170 * dt, 34); // paper: it soon falls at one speed
      b.vx *= Math.exp(-1.9 * dt);
      b.x += b.vx * dt + Math.sin(b.phase + age / 260) * 5 * dt;
      b.y += b.vy * dt;
      if (b.y > h) continue;
      left++;
      const flat = Math.sin(b.phase + (age / 1000) * b.turn);
      ctx.fillStyle = b.c;
      ctx.fillRect(
        Math.round(b.x),
        Math.round(b.y),
        b.w,
        Math.abs(flat) < 0.45 ? 1 : b.h,
      );
    }
    canvas.style.opacity = String(Math.min(1, (LIFE - age) / 500));
    if (!left || age >= LIFE) return stop();
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return stop;
}
