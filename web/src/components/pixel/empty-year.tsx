"use client";

import { useEffect, useRef } from "react";

// The 404's picture: a contribution graph the width of the page with nothing in it but a green 404, breaking up into the
// white page below. Pointing at it (or tapping) commits: squares turn green, deeper on each pass, then fade level by
// level until the year is empty again. Left alone, a stray commit shows up about once a second and doesn't stick, so the
// graph never looks dead and hints that it answers (phones have no pointer to find that out with). The size is CSS (not-found.css); this fills it with whole squares.
const DIGIT: Record<string, (x: number, y: number) => boolean> = {
  // 7 by 11 squares, two squares thick
  "4": (x, y) => x > 4 || y === 6 || y === 7 || (x < 2 && y < 8),
  "0": (x, y) => x < 2 || x > 4 || y < 2 || y > 8,
};
const CODE = "404";
const DW = 7;
const DH = 11;
const COLS = CODE.length * (DW + 2) - 2;
/** the first row of the digits, the last whole row, and the rows the graph has altogether */
const TOP = 3;
const WHOLE = TOP + DH + 1;
const ROWS = 20;
const HOLD = 700; // a painted square keeps its colour this long
const STEP = 260; // then drops a level this often

/** the same number for the same square every time, so a resize redraws the same graph */
const noise = (x: number, y: number) => {
  let h = Math.imul(x + 911, 374761393) ^ Math.imul(y + 37, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const digitAt = (x: number, y: number) => {
  const n = Math.floor(x / (DW + 2));
  const dx = x - n * (DW + 2);
  const dy = y - TOP;
  return (
    n >= 0 &&
    n < CODE.length &&
    dx < DW &&
    dy >= 0 &&
    dy < DH &&
    DIGIT[CODE[n]](dx, dy)
  );
};

export function EmptyYear() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    const css = getComputedStyle(el);
    const greens = [0, 1, 2, 3, 4].map((i) =>
      css.getPropertyValue(`--gh-${i}`).trim(),
    );
    let pitch = 20;
    let left = 0; // where the digits' first square starts
    let first = 0; // the column at the page's left edge, counted from the digits
    let cols = 0;
    let width = 0;
    let raf = 0;
    let from: { x: number; y: number } | null = null;
    /** painted squares: their level and when it next drops */
    const lit = new Map<
      string,
      { x: number; y: number; lv: number; at: number }
    >();
    /** digit columns shown so far */
    let shown = still.matches ? COLS : 0;
    const t0 = performance.now() + 250;

    const has = (x: number, y: number) =>
      y >= 0 &&
      y < ROWS &&
      (y < WHOLE || noise(x, y) > (y - WHOLE + 1) / (ROWS - WHOLE + 1));
    const square = (x: number, y: number, lv: number) => {
      const size = Math.round(pitch * 0.8);
      const px = left + x * pitch;
      const py = y * pitch;
      ctx.clearRect(px, py, size, size);
      ctx.fillStyle = greens[lv];
      ctx.beginPath();
      ctx.roundRect(px, py, size, size, pitch > 16 ? 2.5 : 2);
      ctx.fill();
    };
    /** a digit's square is always one of the three deeper greens */
    const rest = (x: number, y: number) =>
      digitAt(x, y) && x < shown ? 2 + Math.floor(noise(x, y) * 3) : 0;

    const layout = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      width = w;
      pitch = h / ROWS; // whole pixels, set in CSS
      // the digits start on the page's text column
      const text = el.parentElement?.querySelector("h1");
      left = Math.round(
        (text?.getBoundingClientRect().left ?? 0) -
          el.getBoundingClientRect().left,
      );
      first = -Math.ceil(left / pitch);
      cols = Math.ceil((w - left) / pitch);
      el.width = Math.round(w * dpr);
      el.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      for (let y = 0; y < ROWS; y++)
        for (let x = first; x < cols; x++)
          if (has(x, y)) square(x, y, lit.get(`${x},${y}`)?.lv ?? rest(x, y));
    };

    const tick = (now: number) => {
      raf = 0;
      // the 404 is committed week by week, left to right
      const want = Math.min(COLS, Math.floor((now - t0) / 34));
      while (shown < want) {
        const x = shown++;
        for (let y = TOP; y < TOP + DH; y++)
          if (digitAt(x, y)) square(x, y, rest(x, y));
      }
      for (const [key, c] of lit) {
        if (now < c.at) continue;
        c.lv--;
        c.at = now + STEP;
        if (c.lv <= 0) lit.delete(key);
        square(c.x, c.y, Math.max(0, c.lv));
      }
      if (lit.size || shown < COLS) run();
    };
    const run = () => {
      raf ||= requestAnimationFrame(tick);
    };

    const commit = (x: number, y: number, by: number) => {
      if (!has(x, y) || digitAt(x, y)) return;
      const key = `${x},${y}`;
      const lv = Math.min(4, (lit.get(key)?.lv ?? 0) + by);
      lit.set(key, { x, y, lv, at: performance.now() + HOLD });
      square(x, y, lv);
    };
    const at = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      return {
        x: Math.floor((e.clientX - r.left - left) / pitch),
        y: Math.floor((e.clientY - r.top) / pitch),
      };
    };
    const onMove = (e: PointerEvent) => {
      if (still.matches) return;
      const to = at(e);
      if (from && from.x === to.x && from.y === to.y) return;
      // a fast pointer skips squares: fill the line between two readings
      const a = from ?? to;
      const n = Math.max(Math.abs(to.x - a.x), Math.abs(to.y - a.y), 1);
      for (let i = from ? 1 : n; i <= n; i++)
        commit(
          Math.round(a.x + ((to.x - a.x) * i) / n),
          Math.round(a.y + ((to.y - a.y) * i) / n),
          1,
        );
      from = to;
      run();
    };
    // a tap or click is a bigger commit: a small burst round the square
    const onDown = (e: PointerEvent) => {
      if (still.matches) return;
      const { x, y } = at(e);
      for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++) {
          const d = Math.abs(dx) + Math.abs(dy);
          if (d <= 2) commit(x + dx, y + dy, 4 - d);
        }
      from = { x, y };
      run();
    };
    // stray commits: anywhere empty, only while the graph is on screen in a visible tab
    let visible = true;
    let stray = 0;
    const next = () => {
      stray = window.setTimeout(
        () => {
          next();
          if (!visible || document.hidden || still.matches || shown < COLS)
            return;
          for (let tries = 0; tries < 12; tries++) {
            const x = first + Math.floor(Math.random() * (cols - first));
            const y = Math.floor(Math.random() * (WHOLE + 2));
            if (!has(x, y) || digitAt(x, y) || lit.has(`${x},${y}`)) continue;
            commit(x, y, Math.random() < 0.3 ? 2 : 1);
            run();
            return;
          }
        },
        700 + Math.random() * 700,
      );
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
    });
    io.observe(el);
    const onLeave = () => {
      from = null;
    };

    layout();
    run();
    next();
    const ro = new ResizeObserver(() => {
      if (el.clientWidth !== width) layout();
    });
    ro.observe(el);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointerleave", onLeave);
    el.addEventListener("pointercancel", onLeave);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(stray);
      ro.disconnect();
      io.disconnect();
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointerleave", onLeave);
      el.removeEventListener("pointercancel", onLeave);
    };
  }, []);
  return (
    <canvas
      ref={ref}
      className="px-year"
      role="img"
      aria-label="404, in green squares on an empty contribution graph"
    />
  );
}
