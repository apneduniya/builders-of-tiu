import { LEVEL_NAME } from "@/lib/levels";
import type { Level } from "@/lib/types";
import { cn } from "@/lib/utils";
import { EMBLEM_ANIM } from "./anim-emblems";
import { LOOPS } from "./anim-loop";
import { animStyle, Frames } from "./frames";

/**
 * A level's colour emblem, from the sprite in <IconSprite />. Drawn on a 16-cell grid, so it only
 * renders at 16 (the simpler drawing) or 32+ (the full drawing), where every cell is whole pixels.
 */
export function LevelEmblem({
  level,
  size = 16,
  label,
  animate,
  loop,
  className,
}: {
  level: Level;
  size?: 16 | 32 | 48 | 64;
  /** Label only when the emblem stands alone; next to the level name it is decoration. */
  label?: boolean;
  /** Play the level's motion when the label or link around it is hovered (16px drawing only). */
  animate?: boolean;
  /** Hero spots only (band rows): levels whose motion is ambient (flame, crown, egg) play it
   *  endlessly instead of on hover. Needs `animate`. */
  loop?: boolean;
  className?: string;
}) {
  const v = size >= 32 ? "lg" : "sm";
  const anim = animate && v === "sm" ? EMBLEM_ANIM[level] : null;
  const looping = Boolean(anim && loop && LOOPS.has(level));
  return (
    <svg
      viewBox={anim ? "0 0 16 16" : undefined}
      width={size}
      height={size}
      shapeRendering="crispEdges"
      className={cn(
        "px-em",
        anim && "px-anim",
        looping && "px-loop",
        className,
      )}
      data-anim={looping ? level : undefined}
      style={anim ? animStyle(anim) : undefined}
      role={label ? "img" : undefined}
      aria-label={label ? LEVEL_NAME[level] : undefined}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      {anim ? (
        <Frames anim={anim} base={<use href={`#e-${level}-${v}`} />} />
      ) : (
        <use href={`#e-${level}-${v}`} />
      )}
    </svg>
  );
}
