import { LevelEmblem } from "@/components/pixel/emblem";
import { ClaimedTick } from "@/features/claim/claimed-tick";
import { LEVEL_NAME } from "@/lib/levels";
import type { Level } from "@/lib/types";

/**
 * What follows a person's name, in the same order everywhere: the claimed tick, then the level's emblem.
 * The emblem stands in for the level's word, so it carries the word as its label and tooltip.
 */
export function NameMarks({
  claimed,
  level,
  still,
}: {
  claimed: boolean;
  level: Level | null;
  /** Long lists: no motion, one drawing per row. */
  still?: boolean;
}) {
  if (!claimed && !level) return null;
  return (
    <span className="px-marks">
      {claimed && <ClaimedTick still={still} />}
      {level && (
        <span className="px-marks-lv" title={`Level: ${LEVEL_NAME[level]}`}>
          <LevelEmblem level={level} label animate={!still} still={still} />
        </span>
      )}
    </span>
  );
}
