"use client";

import { useEffect, useRef } from "react";
import { ACTS, type Frame, INK, type Pose } from "@/components/pixel/cat-poses";

// The site's cat, up on the plinth beside whoever just arrived, on the scene's own grid.
const W = 24;
const H = 30;

function paint(ctx: CanvasRenderingContext2D, { rows, foot }: Pose) {
  ctx.clearRect(0, 0, W, H);
  const at = (x: number, y: number) => {
    const c = rows[y]?.[x];
    return c && c !== "." ? c : undefined;
  };
  for (let y = -1; y < rows.length; y++)
    for (let x = -1; x <= rows[0]!.length; x++) {
      const c =
        at(x, y) ??
        (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1)
          ? "o"
          : undefined);
      if (!c) continue;
      ctx.fillStyle = INK[c]!;
      ctx.fillRect(x - 1, H - foot + y, 1, 1);
    }
}

/** Sits until the photo lands, is delighted, waves, then settles. */
export function Cat({ landed }: { landed: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches)
      return paint(ctx, ACTS.happy[0]!.pose);
    const show: Frame[] = landed
      ? [
          ...Array.from({ length: 4 }, () => ACTS.happy).flat(),
          ...Array.from({ length: 6 }, () => ACTS.wave).flat(),
        ]
      : [];
    let i = 0;
    let timer = 0;
    const step = () => {
      const f = show[i] ?? ACTS.sit[(i - show.length) % ACTS.sit.length]!;
      i++;
      paint(ctx, f.pose);
      timer = window.setTimeout(step, f.ms);
    };
    step();
    return () => clearTimeout(timer);
  }, [landed]);
  return (
    <canvas ref={ref} width={W} height={H} className="px-wl-cat" aria-hidden />
  );
}
