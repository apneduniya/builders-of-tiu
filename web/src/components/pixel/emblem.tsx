import { LEVEL_NAME } from "@/lib/levels";
import type { Level } from "@/lib/types";
import { cn } from "@/lib/utils";
import { EMBLEM_ANIM } from "./anim-emblems";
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
  className,
}: {
  level: Level;
  size?: 16 | 32 | 48 | 64;
  /** Label only when the emblem stands alone; next to the level name it is decoration. */
  label?: boolean;
  /** Play the level's motion when the label or link around it is hovered (16px drawing only). */
  animate?: boolean;
  className?: string;
}) {
  const v = size >= 32 ? "lg" : "sm";
  const anim = animate && v === "sm" ? EMBLEM_ANIM[level] : null;
  return (
    <svg
      viewBox={anim ? "0 0 16 16" : undefined}
      width={size}
      height={size}
      shapeRendering="crispEdges"
      className={cn("px-em", anim && "px-anim", className)}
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
