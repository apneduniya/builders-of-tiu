import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { LOOPS, type LoopName } from "./anim-loop";
import type { Anim } from "./frames";
import "./anim.css";
import "./anim-loop.css";

/** empty cells between two pictures, so that a box which lands between two of the screen's pixels never shows a sliver of the
 *  next one. The same number is in design/emblems/anim.py */
const GAP = 2;

/**
 * An icon that never stops moving: its pictures side by side in one strip, seen through a box one picture wide, and the
 * strip steps along (anim-loop.css). Moving a drawing that is already painted costs the page next to nothing; showing and hiding
 * its parts made the browser paint and layer the page again at every step.
 *
 * The first picture is the still icon. The others aren't laid out until the icon comes on screen (step-loops.tsx).
 */
export function LoopIcon({
  name,
  size = 16,
  cells = 16,
  first,
  rest,
  label,
  className,
}: {
  name: LoopName;
  size?: number;
  /** the grid it is drawn on */
  cells?: 12 | 16;
  first: ReactNode;
  /** the later pictures, in their places along the strip and marked .px-ff: a <Strip />, or a <use> of one in the sprite */
  rest: ReactNode;
  label?: string;
  className?: string;
}) {
  return (
    // biome-ignore lint/a11y/useAriaPropsSupportedByRole: with a label it is always an img
    <span
      className={cn("px-loop", className)}
      data-anim={name}
      style={
        size === 16
          ? undefined
          : ({ "--s": `${size}px` } as React.CSSProperties)
      }
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <svg viewBox={`0 0 ${(cells + GAP) * LOOPS[name]} ${cells}`}>
        {first}
        {rest}
      </svg>
    </span>
  );
}

/** An icon's frames in their places along its strip, after the still picture. */
export function Strip({
  frames,
  cells = 16,
}: {
  frames: Anim["frames"];
  cells?: 12 | 16;
}) {
  return frames.map(([dx, dy, layers], i) => (
    <g
      // biome-ignore lint/suspicious/noArrayIndexKey: frames are fixed and ordered
      key={i}
      transform={`translate(${(cells + GAP) * (i + 1) + dx} ${dy})`}
    >
      {layers.map(([fill, d]) => (
        <path key={fill} fill={fill} d={d} />
      ))}
    </g>
  ));
}
