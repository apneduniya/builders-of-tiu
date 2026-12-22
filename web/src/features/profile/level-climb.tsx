import { LevelEmblem } from "@/components/pixel/emblem";
import { LEVEL_FLOOR, LEVEL_NAME } from "@/lib/levels";

const CELL = 0.5; // BQ per cell: 20 cells for BQ 0 to 10, and every level starts on a cell's edge

/**
 * The whole climb, for someone with no next level: a cell per half BQ, split where each level
 * starts, with that level's emblem and starting BQ under it. The cell the score falls in is filled.
 */
export function LevelClimb({ bq }: { bq: number }) {
  const filled = Math.floor(bq / CELL) + 1;
  return (
    <div
      className="px-climb"
      role="img"
      aria-label={`BQ ${bq.toFixed(1)} of 10. ${LEVEL_FLOOR.map(([l, at]) => `${LEVEL_NAME[l]} starts at ${at}`).join(", ")}.`}
    >
      {Array.from({ length: 10 / CELL }, (_, i) => {
        const start = LEVEL_FLOOR.find(([, at]) => at === i * CELL);
        return (
          <i
            // biome-ignore lint/suspicious/noArrayIndexKey: fixed 20 cells
            key={i}
            className={i < filled ? "on" : undefined}
            data-start={start?.[0]}
          >
            {start && (
              <span>
                <LevelEmblem level={start[0]} />
                {start[1]}
              </span>
            )}
          </i>
        );
      })}
    </div>
  );
}
