"use client";

import { useEffect, useRef } from "react";
import { SNAKE, snakeRoute } from "./snake-path";

const STEP = 100; // ms a square, as in the README version

/**
 * The contribution snake from GitHub READMEs (Platane/snk): it eats the year shade by shade, what it has eaten piles up
 * in the bar below, then it goes home and starts again. The four segments glide on their own Web Animations; the days
 * and the bar follow the head's clock. It rests off screen. Under reduced motion there is no snake and the bar is full.
 */
export function CalendarSnake({
  weeks,
  children,
}: {
  weeks: number;
  /** the calendar: one <i> per day down each week, data-l for its shade (1 to 4) */
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    const list = bar.current;
    if (!el || !list) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    const segments = [...el.querySelectorAll<HTMLElement>(".px-snk-s")];
    const all = [...el.querySelectorAll<HTMLElement>(".px-cal i")];
    let stop = () => {};
    let shown = 0;

    const start = (cells: HTMLElement[]) => {
      const route = snakeRoute(cells.map((c) => Number(c.dataset.l ?? 0)));
      const steps = route.length - SNAKE;
      if (!steps) return;

      // the meals in order, and the bar as one run per shade
      const meals: { step: number; cell: HTMLElement; run: number }[] = [];
      const runs: { shade: string; n: number; at: number }[] = [];
      const eaten = new Set<HTMLElement>();
      for (let step = 1; step <= steps; step++) {
        const { x, y } = route[step + SNAKE - 1];
        const cell = y >= 0 && y < 7 && x >= 0 ? cells[x * 7 + y] : undefined;
        if (!cell?.dataset.l || eaten.has(cell)) continue;
        eaten.add(cell);
        if (runs.at(-1)?.shade !== cell.dataset.l)
          runs.push({ shade: cell.dataset.l, n: 0, at: meals.length });
        const run = runs[runs.length - 1];
        run.n++;
        meals.push({ step, cell, run: runs.length - 1 });
      }
      const blocks = runs.map((r) => {
        const b = document.createElement("i");
        b.dataset.l = r.shade;
        b.style.left = `${(r.at / meals.length) * 100}%`;
        b.style.width = `${(r.n / meals.length) * 100}%`;
        return b;
      });
      list.replaceChildren(...blocks);
      const fill = (run: number, done: number) => {
        blocks[run].style.transform = `scaleX(${done / runs[run].n})`;
      };
      if (still.matches) {
        runs.forEach((r, i) => {
          fill(i, r.n);
        });
        stop = () => list.replaceChildren();
        return;
      }

      const anims = segments.map((s, k) => {
        const at = (step: number) => route[step + SNAKE - 1 - k];
        const frames: Keyframe[] = [];
        for (let i = 0; i <= steps; i++) {
          const p = at(i);
          // only the corners: a straight run is one glide
          if (i > 0 && i < steps) {
            const [a, b] = [at(i - 1), at(i + 1)];
            if (a.x + b.x === 2 * p.x && a.y + b.y === 2 * p.y) continue;
          }
          frames.push({
            offset: i / steps,
            transform: `translate(${p.x * 100}%, ${p.y * 100}%)`,
          });
        }
        return s.animate(frames, {
          duration: steps * STEP,
          iterations: Number.POSITIVE_INFINITY,
        });
      });
      el.dataset.on = "";

      let next = 0; // the next meal
      let timer = 0;
      const reset = () => {
        for (const m of meals.slice(0, next)) delete m.cell.dataset.ate;
        for (let i = 0; i < runs.length; i++) fill(i, 0);
        next = 0;
      };
      const tick = () => {
        const step = (Number(anims[0].currentTime ?? 0) / STEP) % steps;
        if (next && step < meals[next - 1].step) reset(); // a new lap
        while (next < meals.length && meals[next].step <= step) {
          const { cell, run } = meals[next];
          cell.dataset.ate = "";
          next++;
          fill(run, next - runs[run].at);
        }
        // the segments glide by themselves: sleep until the next bite, or the next lap
        const wake = next < meals.length ? meals[next].step : steps;
        timer = window.setTimeout(tick, Math.max(8, (wake - step) * STEP));
      };
      reset();
      const io = new IntersectionObserver(([e]) => {
        clearTimeout(timer);
        for (const a of anims) e.isIntersecting ? a.play() : a.pause();
        if (e.isIntersecting) tick();
      });
      io.observe(el);
      stop = () => {
        io.disconnect();
        clearTimeout(timer);
        for (const a of anims) a.cancel();
        reset();
        list.replaceChildren();
        delete el.dataset.on;
      };
    };

    // phones show the latest half of the year: the snake only knows the days on screen
    const setup = (force?: boolean) => {
      const cells = all.filter((c) => c.offsetWidth);
      if (!cells.length || (cells.length === shown && !force)) return;
      shown = cells.length;
      stop();
      stop = () => {};
      start(cells);
    };
    const ro = new ResizeObserver(() => setup());
    // working out the route takes a moment, so not before the calendar is close
    const near = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        near.disconnect();
        ro.observe(el);
      },
      { rootMargin: "300px" },
    );
    near.observe(el);
    const again = () => {
      if (shown) setup(true);
    };
    still.addEventListener("change", again);
    return () => {
      near.disconnect();
      ro.disconnect();
      still.removeEventListener("change", again);
      stop();
    };
  }, []);

  return (
    <div
      ref={ref}
      className="px-snk"
      style={{ "--weeks": weeks } as React.CSSProperties}
    >
      {children}
      {Array.from({ length: SNAKE }, (_, k) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: fixed segments, head first
        <span key={k} className="px-snk-s" aria-hidden />
      ))}
      <div ref={bar} className="px-snk-bar" aria-hidden />
    </div>
  );
}
