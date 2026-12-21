import { LEVEL_NAME } from "@/lib/levels";
import type { Level } from "@/lib/types";
import { cn } from "@/lib/utils";
import { EMBLEM_ANIM_LG } from "./anim-emblems-lg";
import { LOOPS } from "./anim-loop";
import { LevelEmblem } from "./emblem";
import { animStyle, Frames } from "./frames";

/**
 * The level as a pill with its emblem. Reads before the decimal score. The big pill (the profile's
 * level) is a hero spot: ambient motions (flame, crown, egg) loop, the rest play on hover. It is
 * the one emblem a visitor stops on, so it may celebrate even though it is not a link.
 */
export function LevelPill({
  level,
  big,
  className,
}: {
  level: Level;
  big?: boolean;
  className?: string;
}) {
  const anim = EMBLEM_ANIM_LG[level];
  return (
    <span
      className={cn("px-lv", big && "big px-anim-host", className)}
      data-lv={level}
    >
      {big ? (
        <svg
          viewBox="0 0 16 16"
          width={32}
          height={32}
          shapeRendering="crispEdges"
          className={cn("px-em px-anim", LOOPS.has(level) && "px-loop")}
          data-anim={LOOPS.has(level) ? level : undefined}
          style={animStyle(anim)}
          aria-hidden="true"
          focusable="false"
        >
          <Frames anim={anim} base={<use href={`#e-${level}-lg`} />} />
        </svg>
      ) : (
        <LevelEmblem level={level} size={16} />
      )}
      {LEVEL_NAME[level]}
    </span>
  );
}
