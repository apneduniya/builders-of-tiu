import { LoopIcon } from "@/components/pixel/loop-icon";
import { CLAIMS } from "@/lib/claims";

const WHY = "Claimed: the owner signed in with GitHub";

/** The blue tick after a claimed person's name (Adarsh, 23 Dec 2026): the owner signed in and stands behind this
 *  profile. It says nothing about score or rank. Drawn on the emblems' 16-cell grid (design/emblems/tick.py) and kept
 *  once in the sprites, so it only takes sizes where every cell is whole pixels. The crown's light crosses it in a
 *  loop (Adarsh, 24 Dec 2026), timed to reach a crown beside it next. */
export function ClaimedTick({
  size = 16,
  still,
}: {
  size?: 16 | 32 | 48;
  /** Never moves: for lists of hundreds (search, the students page). */
  still?: boolean;
}) {
  if (!CLAIMS) return null;
  return (
    <span role="img" aria-label={WHY} title={WHY} className="px-tick">
      {still ? (
        <svg
          viewBox="0 0 16 16"
          width={size}
          height={size}
          shapeRendering="crispEdges"
          aria-hidden="true"
          focusable="false"
        >
          <use href="#i-claimed" />
        </svg>
      ) : (
        <LoopIcon
          name="claimed"
          size={size}
          first={<use href="#i-claimed" width="16" height="16" />}
          rest={<use className="px-ff" href="#i-claimed-loop" />}
        />
      )}
    </span>
  );
}
