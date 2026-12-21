// Hover animation for pixel icons, after lucide-animated but on the pixel grid: an icon's
// sprite frames play once when its link, button or label is hovered, then the drawing returns.
// CSS only (anim.css): no client code, off for touch, keyboard focus and reduced motion.
import type { ReactNode } from "react";
import "./anim.css";
import "./anim-loop.css";

type Layer = readonly [fill: string, d: string];
export type Anim = {
  /** How long each frame shows. */
  ms: number;
  /** Each frame is [dx, dy, layers]: a redrawn map, shifted by whole cells. */
  frames: readonly (readonly [number, number, readonly Layer[]])[];
};

/** The base drawing plus hidden frames; put it inside an <svg className="px-anim">. */
export function Frames({ anim, base }: { anim: Anim; base: ReactNode }) {
  return (
    <>
      <g className="px-fb">{base}</g>
      {anim.frames.map(([dx, dy, layers], i) => (
        <g
          // biome-ignore lint/suspicious/noArrayIndexKey: frames are fixed and ordered
          key={i}
          className="px-ff"
          transform={dx || dy ? `translate(${dx} ${dy})` : undefined}
          style={{ "--i": i } as React.CSSProperties}
        >
          {layers.map(([fill, d]) => (
            <path key={fill} fill={fill} d={d} />
          ))}
        </g>
      ))}
    </>
  );
}

/** Inline style that sets the timing for an svg holding <Frames>. */
export const animStyle = (anim: Anim) =>
  ({
    "--ms": `${anim.ms}ms`,
    "--n": anim.frames.length,
  }) as React.CSSProperties;
