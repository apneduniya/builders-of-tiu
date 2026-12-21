import { LEVEL_NAME } from "@/lib/levels";
import type { Level } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * A level's colour emblem, from the sprite in <IconSprite />. Drawn on a 16-cell grid, so it only
 * renders at 16 (the simpler drawing) or 32+ (the full drawing), where every cell is whole pixels.
 */
export function LevelEmblem({
  level,
  size = 16,
  label,
  className,
}: {
  level: Level;
  size?: 16 | 32 | 48 | 64;
  /** Label only when the emblem stands alone; next to the level name it is decoration. */
  label?: boolean;
  className?: string;
}) {
  const v = size >= 32 ? "lg" : "sm";
  return (
    <svg
      width={size}
      height={size}
      shapeRendering="crispEdges"
      className={cn("px-em", className)}
      role={label ? "img" : undefined}
      aria-label={label ? LEVEL_NAME[level] : undefined}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      <use href={`#e-${level}-${v}`} />
    </svg>
  );
}
