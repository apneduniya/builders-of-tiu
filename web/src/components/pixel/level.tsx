import { LEVEL_NAME, LEVEL_SPRITE } from "@/lib/levels";
import type { Level } from "@/lib/types";
import { cn } from "@/lib/utils";
import { PixelSprite } from "./sprite";

/** The level as a pill with its icon. Reads before the decimal score. */
export function LevelPill({
  level,
  big,
  className,
}: {
  level: Level;
  big?: boolean;
  className?: string;
}) {
  return (
    <span className={cn("px-lv", big && "big", className)} data-lv={level}>
      <PixelSprite name={LEVEL_SPRITE[level]} size={big ? 24 : 18} />
      {LEVEL_NAME[level]}
    </span>
  );
}
