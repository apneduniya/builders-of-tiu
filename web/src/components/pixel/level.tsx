import { LEVEL_NAME, LEVEL_SPRITE, LEVEL_TINT } from "@/lib/levels";
import type { Level } from "@/lib/types";
import { cn } from "@/lib/utils";
import { PixelSprite } from "./sprite";

/** The level as a tinted pill with its sprite. Reads before the decimal score. */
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
    <span
      className={cn("px-lv", big && "big", className)}
      style={{ "--t": LEVEL_TINT[level] } as React.CSSProperties}
    >
      <PixelSprite name={LEVEL_SPRITE[level]} />
      {LEVEL_NAME[level]}
    </span>
  );
}

/** The small level label shown under a name on phones, where the pill column is hidden. */
export function LevelMini({ level }: { level: Level }) {
  return (
    <span className="px-lvm">
      <PixelSprite name={LEVEL_SPRITE[level]} />
      {LEVEL_NAME[level]} ·
    </span>
  );
}
