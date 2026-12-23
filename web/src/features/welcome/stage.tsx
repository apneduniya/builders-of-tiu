"use client";

import { useEffect, useRef } from "react";
import { ACTS, type Frame, INK, type Pose } from "@/components/pixel/cat-poses";
import { drawPlinths } from "@/components/pixel/podium-art";

// The podium's brick plinth and the site's cat, on the hero's 4px grid. The photo stands on the plinth (welcome.css).
const W = 88;
const H = 36;
const PLINTH = { x: 24, y: 27, w: 40, h: 9, place: 0 };
const CAT_X = 63;

const cells = ({ rows }: Pose) => {
  const at = (x: number, y: number) => {
    const c = rows[y]?.[x];
    return c && c !== "." ? c : undefined;
  };
  const out: [number, number, string][] = [];
  for (let y = -1; y < rows.length; y++)
    for (let x = -1; x <= rows[0]!.length; x++) {
      // the cat and the page are both white, so its empty neighbours become an outline
      const c =
        at(x, y) ??
        (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1)
          ? "o"
          : undefined);
      if (c) out.push([x, y, INK[c]!]);
    }
  return out;
};

/** The cat sits, is delighted when the photo lands (`at` ms), then waves and settles. */
const SHOW = (at: number): Frame[] => [
  { pose: ACTS.sit[0]!.pose, ms: at },
  ...ACTS.happy,
  ...ACTS.happy,
  ...ACTS.happy,
  ...Array.from({ length: 5 }, () => ACTS.wave).flat(),
];

export function Stage({ landsAt }: { landsAt: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    // the plinth never changes, so it is drawn once and copied under each picture of the cat
    const brick = new OffscreenCanvas(W, H);
    const on = brick.getContext("2d", { willReadFrequently: true })!;
    const put =
      (to: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D) =>
      (x: number, y: number, c: string) => {
        to.fillStyle = c;
        to.fillRect(x, y, 1, 1);
      };
    const lay = put(on);
    drawPlinths(
      {
        set: lay,
        get: (x, y) => {
          const [r, g, b, a] = on.getImageData(x, y, 1, 1).data;
          return [r!, g!, b!, a!];
        },
        dim: (x, y, k) => {
          const [r, g, b, a] = on.getImageData(x, y, 1, 1).data;
          // nothing to darken where the page shows through
          if (a) lay(x, y, `rgb(${r! * k} ${g! * k} ${b! * k})`);
        },
      },
      [PLINTH],
      undefined as never, // the brick brings its own colours
      "day",
    );
    const set = put(ctx);
    const draw = (pose: Pose) => {
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(brick, 0, 0);
      for (const [x, y, c] of cells(pose)) set(CAT_X + x, H - pose.foot + y, c);
    };
    const rest = ACTS.sit;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      draw(ACTS.happy[0]!.pose);
      return;
    }
    const show = SHOW(landsAt);
    let i = 0;
    let timer = 0;
    const step = () => {
      const f =
        i < show.length ? show[i]! : rest[(i - show.length) % rest.length]!;
      i++;
      draw(f.pose);
      timer = window.setTimeout(step, f.ms);
    };
    step();
    return () => clearTimeout(timer);
  }, [landsAt]);
  return (
    <canvas ref={ref} width={W} height={H} className="px-wl-art" aria-hidden />
  );
}
