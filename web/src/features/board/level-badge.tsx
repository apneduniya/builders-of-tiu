import { SpriteIcon } from "@/components/site/sprite";
import { LEVEL_LABEL, LEVEL_STEP } from "@/lib/levels";
import type { Level } from "@/lib/types";
import { cn } from "@/lib/utils";

// A hexagon emblem fills up level by level (Top is gold, like the podium medal); the word carries the meaning.
const TONE: Record<Level, string> = {
  top: "bg-foreground/[0.12] font-semibold text-foreground",
  strong: "bg-foreground/[0.07] text-foreground",
  builder: "bg-foreground/[0.05] text-foreground/80",
  starting: "bg-foreground/[0.035] text-muted-foreground",
  newcomer: "bg-foreground/[0.035] text-muted-foreground",
};

export function LevelBadge({
  level,
  className,
}: {
  level: Level;
  className?: string;
}) {
  const step = LEVEL_STEP[level];
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-md pr-2.5 pl-2 text-xs font-medium",
        TONE[level],
        className,
      )}
    >
      <SpriteIcon name={`lv-${step as 1 | 2 | 3 | 4 | 5}`} size={14} />
      {LEVEL_LABEL[level]}
    </span>
  );
}
