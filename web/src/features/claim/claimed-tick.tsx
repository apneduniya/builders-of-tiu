import { CLAIMS } from "@/lib/claims";

const WHY = "Claimed: the owner signed in with GitHub";

/** The blue tick after a claimed person's name (Adarsh, 23 Dec 2026): the owner signed in and stands behind this
 *  profile. It says nothing about score or rank. Drawn on the emblems' 16-cell grid (design/emblems/tick.py) and kept
 *  once in <IconSprite />, so it only takes sizes where every cell is whole pixels. */
export function ClaimedTick({ size = 16 }: { size?: 16 | 32 | 48 }) {
  if (!CLAIMS) return null;
  return (
    <span role="img" aria-label={WHY} title={WHY} className="px-tick">
      <svg
        width={size}
        height={size}
        shapeRendering="crispEdges"
        aria-hidden="true"
        focusable="false"
      >
        <use href="#i-claimed" />
      </svg>
    </span>
  );
}
