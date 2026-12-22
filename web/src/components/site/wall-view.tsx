"use client";

import { type CSSProperties, type ReactNode, useEffect, useRef } from "react";
import { FLOOR_H, paintFloor, paintWall } from "./wall";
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
 * The footer's brick, behind its content (`children`) and as tall as it. On the boards the river's floor lies straight on
 * it; other pages get a floor of their own that comes out of the page's white.
 */
export function WallView({ n, children }: { n: number; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const floor = useRef<HTMLCanvasElement>(null);
  const wall = useRef<HTMLCanvasElement>(null);
  const shade = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = box.current;
    if (!el || !floor.current || !wall.current || !shade.current) return;
    const parts = {
      floor: floor.current,
      canvas: wall.current,
      shade: shade.current,
    };
    let was = "";
    const draw = () => {
      const phone = window.matchMedia("(max-width: 640px)").matches;
      const px = phone ? 3 : 4;
      const at = el.getBoundingClientRect();
      if (!at.width || !at.height) return;
      const w = Math.ceil(at.width / px);
      const h = Math.ceil(at.height / px);
      if (was === `${w} ${h} ${px}`) return;
      was = `${w} ${h} ${px}`;
      put(parts.floor, 1, paintFloor(w, px));
      // twice over, so it can go by without an end while the cat runs
      put(parts.canvas, px, paintWall(n, w, h), 2);
      parts.canvas.style.transform = "";
      setWall({ ...parts, period: w * px });
    };
    const sizes = new ResizeObserver(draw);
    sizes.observe(el);
    return () => {
      sizes.disconnect();
      setWall(null);
    };
  }, [n]);

  return (
    <>
      <div className="px-floor" style={{ "--rows": FLOOR_H } as CSSProperties}>
        <canvas ref={floor} aria-hidden />
      </div>
      <div ref={box} className="px-wall">
        <canvas ref={wall} aria-hidden />
        <div ref={shade} className="px-wall-night" />
        {children}
      </div>
    </>
  );
}
