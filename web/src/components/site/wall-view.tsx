"use client";

import { type CSSProperties, type ReactNode, useEffect, useRef } from "react";
import { paintMist, paintWall, RISE } from "./wall";
import { setWall } from "./wall-slide";

function put(
  cv: HTMLCanvasElement,
  px: number,
  art: { w: number; h: number; out: Uint8ClampedArray<ArrayBuffer> },
  copies = 1,
) {
  cv.width = art.w * copies;
  cv.height = art.h;
  cv.style.width = `${art.w * copies * px}px`;
  cv.style.height = `${art.h * px}px`;
  const ctx = cv.getContext("2d");
  const img = new ImageData(art.out, art.w, art.h);
  for (let i = 0; i < copies; i++) ctx?.putImageData(img, i * art.w, 0);
}

/**
 * The footer's brick, behind its content (`children`) and as tall as it. On the boards and the welcome the river's stone lies
 * straight on it; other pages get a floor of their own that comes out of the page's white.
 */
export function WallView({ n, children }: { n: number; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const mist = useRef<HTMLCanvasElement>(null);
  const wall = useRef<HTMLCanvasElement>(null);
  const shade = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = box.current;
    if (!el || !mist.current || !wall.current || !shade.current) return;
    const white = mist.current;
    const parts = {
      canvas: wall.current,
      shade: shade.current,
    };
    let was = "";
    const draw = () => {
      // a drawn river that ends in a ledge lies on this wall: the run, or the welcome's (whose cells stay 4 on phones)
      const ledge = document.querySelector("[data-ledge]");
      const phone = window.matchMedia("(max-width: 640px)").matches;
      const px = phone && !ledge ? 3 : 4;
      const at = el.getBoundingClientRect();
      if (!at.width || !at.height) return;
      const w = Math.ceil(at.width / px);
      const h = Math.ceil(at.height / px);
      const river =
        ledge !== null || document.querySelector(".px-run") !== null;
      const now = `${w} ${h} ${px} ${river}`;
      if (was === now) return;
      was = now;
      if (!river) put(white, 1, paintMist(w, px));
      // twice over, so it can go by without an end while the cat runs
      put(parts.canvas, px, paintWall(n, w, h, river), 2);
      parts.canvas.style.transform = "";
      setWall({ ...parts, period: w * px });
    };
    const sizes = new ResizeObserver(draw);
    // the padding counts: it is what changes between a board and another page
    sizes.observe(el, { box: "border-box" });
    return () => {
      sizes.disconnect();
      setWall(null);
    };
  }, [n]);

  return (
    <div
      ref={box}
      className="px-wall"
      style={{ "--rise": RISE } as CSSProperties}
    >
      <canvas ref={wall} aria-hidden />
      <div ref={shade} className="px-wall-night" />
      <canvas ref={mist} className="px-wall-mist" aria-hidden />
      {children}
    </div>
  );
}
