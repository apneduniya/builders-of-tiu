import { LEVEL_NAME } from "@/lib/levels";
import type { Level } from "@/lib/types";
import { cn } from "@/lib/utils";
import { LevelEmblem } from "./emblem";

/** The level as a pill with its emblem. Reads before the decimal score. */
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
      <LevelEmblem level={level} size={big ? 32 : 16} />
      {LEVEL_NAME[level]}
    </span>
  );
}
