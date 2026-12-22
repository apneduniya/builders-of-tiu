"use client";

import { type CSSProperties, useEffect, useRef } from "react";
import { useMe } from "@/hooks/use-me";
import { heightFor, paintWall, WALLS } from "./wall";

/** The wall at the window's own width, with your brick in blue once you've said which student you are. */
export function WallView({ n }: { n: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const me = useMe();

  useEffect(() => {
    const cv = ref.current;
    const box = cv?.parentElement;
    if (!cv || !box) return;
    let was = "";
    const draw = () => {
      const size = WALLS.find(
        (s) => window.matchMedia(`(min-width: ${s.min}px)`).matches,
      );
      if (!size || !box.clientWidth) return;
      const w = Math.ceil(box.clientWidth / size.px);
      if (was === `${w} ${size.px}`) return;
      was = `${w} ${size.px}`;
      const wall = paintWall(size, n, w, me);
      cv.width = wall.w;
      cv.height = wall.h;
      cv.style.width = `${wall.w * size.px}px`;
      cv.style.height = `${wall.h * size.px}px`;
      cv.getContext("2d")?.putImageData(
        new ImageData(wall.out, wall.w, wall.h),
        0,
        0,
      );
    };
    const sizes = new ResizeObserver(draw);
    sizes.observe(box);
    return () => sizes.disconnect();
  }, [n, me]);

  // each window size's height is known up front, so nothing moves when the drawing arrives
  const heights = Object.fromEntries(
    WALLS.map((s) => [`--h${s.min}`, `${heightFor(s, n) * s.px}px`]),
  ) as CSSProperties;
  return (
    <div className="px-wall" style={heights} aria-hidden>
      <canvas ref={ref} />
    </div>
  );
}

/** the end of the wall's caption, for someone who has picked their profile */
export function YourBrickLine() {
  return useMe() ? <> Yours is blue.</> : null;
}
